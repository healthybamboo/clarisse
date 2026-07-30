import { type Issue, NodePosition, PublishStatus, type Stance } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import { isRateLimitError } from "../../jobs/rateLimit.ts";
import type { IdGenerator } from "../../ports/idGenerator.ts";
import type { IssueDraftGeneratorRegistry } from "../../ports/issueDraftGeneratorRegistry.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { OgImageFetcher } from "../../ports/ogImageFetcher.ts";
import type { OutletRepository } from "../../ports/outletRepository.ts";
import { resolveEffort } from "../aiSettings/aiEffort.ts";
import type { GetAiSettings } from "../aiSettings/getAiSettings.ts";
import { NotificationEvent } from "../notification/notificationEvent.ts";
import type { NotifyEvent } from "../notification/notifyEvent.ts";
import type { GenerateOpinionMapDraft } from "../opinionMap/generateOpinionMapDraft.ts";
import { appendGeneratedBranch } from "./generatedCausalTree.ts";
import type { IssueGenerationCommand } from "./issueGenerationCommand.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";
import type { CausalEdgeCommand, CausalNodeCommand } from "./newIssueCommand.ts";

/**
 * 生成した issue に付けた意見マップの結果。
 *
 * 意見マップは issue と 1 対 1 なので、issue を作ったら必ず作りにいく。ただし**作れなくても
 * issue は捨てない**（因果マップだけでも記事として成立するし、意見マップは後から作り直せる）ので、
 * 作れたかどうかをこの形で持ち帰り、呼び出し元が要約・通知・画面に出せるようにする。
 * @property generated - 意見マップを作れたなら `true`。
 * @property stanceCount - 採用できた立場の数（登録媒体に一致し、出典リンクが生きているもの）。
 * @property rateLimited - AI のレート上限で作れなかったなら `true`（呼び出し元は打ち切りを判断する）。
 * @property error - 作れなかった理由。作れたなら `null`。
 */
export interface AttachedOpinionMap {
  generated: boolean;
  stanceCount: number;
  rateLimited: boolean;
  error: string | null;
}

/**
 * 下書き生成 1 件の結果（issue と、それに付いた意見マップ）。
 * @property issue - 作成した {@link Issue}（下書き）。
 * @property opinion - 付随して作った意見マップの結果（{@link AttachedOpinionMap}）。
 */
export interface IssueDraftResult {
  issue: Issue;
  opinion: AttachedOpinionMap;
}

/**
 * AI が生成した下書きを Issue として保存するユースケース。
 *
 * **意見マップまで作って 1 記事**とする。因果マップだけでは「LLM の出力をそのまま置いた」状態で、
 * 各媒体がその論点をどう報じているか（実在の出典に基づく調査と検証）が欠ける。意見マップは issue と
 * 1 対 1 なので、保存できたらそのまま {@link GenerateOpinionMapDraft} を呼ぶ。作れなかった場合でも
 * issue は残し、理由を {@link AttachedOpinionMap} に載せて返す。
 *
 * どのプロバイダ・モデルを使うかは設定（{@link GetAiSettings}）が決め、ここは選ばれた生成器を呼ぶ。
 * 生成ポートは ID を持たない構造だけを返す。ID の採番・親子関係・エッジの向き（原因→注目→未来）は
 * ここで組み立て、保存前に {@link Issue.isValid} で検証する。
 * 生成物は必ず**下書き**（{@link PublishStatus.Draft}）にする — 人が見る前に配信対象にしない。
 * 生成は数分かかることがあるので、保存できたら {@link NotifyEvent} で「生成が終わった」を通知する
 * （購読していなければ何も起きない。通知の失敗で生成結果は捨てない）。
 */
@injectable()
export class GenerateIssueDraft {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_DRAFT_GENERATOR_REGISTRY)
    private readonly registry: IssueDraftGeneratorRegistry,
    @inject(TOKENS.GET_AI_SETTINGS) private readonly settings: GetAiSettings,
    @inject(TOKENS.ID_GENERATOR) private readonly ids: IdGenerator,
    @inject(TOKENS.NOTIFY_EVENT) private readonly notify: NotifyEvent,
    @inject(TOKENS.GENERATE_OPINION_MAP_DRAFT)
    private readonly opinionMaps: GenerateOpinionMapDraft,
    @inject(TOKENS.OG_IMAGE_FETCHER) private readonly ogImages: OgImageFetcher,
    @inject(TOKENS.OUTLET_REPOSITORY) private readonly outlets: OutletRepository,
  ) {}

  /**
   * 主題から下書きを生成して保存し、続けて意見マップを作って結果を返す。
   * @param command - interface 層で検証済みの生成条件（{@link IssueGenerationCommand}）。
   * @param options.notify - 完了通知を出すなら `true`（既定）。**まとめ生成では `false` にする**
   *   （1 本ごとに通知すると 1 回のバッチで数十通届いてしまうため、呼び出し元が 1 通にまとめる）。
   * @returns 作成した issue と意見マップの結果（{@link IssueDraftResult}）。
   * @throws {IssueValidationError} 生成物がドメイン不変条件を満たさない場合。
   * @throws {Error} 使えるプロバイダが無い・生成に失敗した・同じ ID の Issue が既に存在する場合。
   */
  async execute(
    command: IssueGenerationCommand,
    options?: { notify?: boolean },
  ): Promise<IssueDraftResult> {
    const { effective } = await this.settings.execute();
    if (!effective) {
      throw new Error("使える AI プロバイダがありません（API キーが未設定です）。");
    }
    const generator = await this.registry.find(effective.provider);
    if (!generator) {
      throw new Error(`AI プロバイダを解決できません: ${effective.provider}`);
    }

    const draft = await generator.generate({
      model: effective.model,
      effort: resolveEffort(effective.provider, effective.model, effective.effort),
      topic: command.topic,
      context: command.context,
      causeCount: command.causeCount,
      futureCount: command.futureCount,
    });

    const focalId = this.ids.next();
    const nodes: CausalNodeCommand[] = [
      {
        id: focalId,
        position: NodePosition.Focal,
        title: draft.title,
        description: draft.focal.description,
        confidence: draft.focal.confidence,
        label: draft.focal.label,
        parentId: null,
        order: 0,
        sources: draft.focal.sources,
      },
    ];
    const edges: CausalEdgeCommand[] = [];

    const nextId = (): string => this.ids.next();
    appendGeneratedBranch(nextId, draft.causes, NodePosition.Cause, focalId, nodes, edges);
    appendGeneratedBranch(nextId, draft.futures, NodePosition.Future, focalId, nodes, edges);

    // 出典記事の代表画像を取り込む（reader が各ノードに出す）。
    await this.attachNodeImages(nodes);

    const existing = await this.repository.findAll();
    const input = {
      id: command.id,
      slug: this.uniqueSlug(draft.slug, existing),
      categoryId: command.categoryId,
      title: draft.title,
      lead: draft.lead,
      status: PublishStatus.Draft,
      publishedAt: null,
      heroImageUrl: null as string | null,
      causalMap: { nodes, edges },
    };
    const issue = this.inputMapper.map(input);
    if (!issue.isValid()) {
      throw new IssueValidationError(issue);
    }
    if (existing.some((i) => i.id === issue.id)) {
      throw new Error(`issue already exists: ${issue.id}`);
    }
    await this.repository.save(issue);

    // 保存してから作る。意見マップの生成は保存済みの issue を ID で引き直す（焦点事象 ID は
    // リポジトリが因果マップの FOCAL ノードから導出して初めて確定するため、保存前は引けない）。
    const { attached: opinion, stances } = await this.attachOpinionMap(issue, command.context);

    // 記事の画像は意見マップから借りる。自前の画像は無いが、各媒体の報道記事には代表画像がある
    // ——**論点の中心に最も近い立場**の記事画像なら、その記事を代表させて大きく崩れない。
    const hero = await this.pickHeroImage(stances);
    const saved =
      hero === null
        ? issue
        : this.inputMapper.map({
            ...input,
            heroImageUrl: hero.imageUrl,
            // 借りた画像は**必ず出所と一緒に**持たせる（誰の画像か示せないまま載せない）。
            heroImageCredit: { outlet: hero.outletName, url: hero.sourceUrl },
          });
    if (hero !== null) await this.repository.save(saved);

    if (options?.notify !== false) {
      await this.notify.execute(
        NotificationEvent.AiGenerationCompleted,
        `[Clarisse] AI 生成が完了しました（イシューの下書き）\n${t(issue.title, "ja")}\n${this.describeOpinion(opinion)}\n/issues/${issue.id}/edit`,
      );
    }
    return { issue: saved, opinion };
  }

  /**
   * 保存済みの issue に意見マップを作る。
   *
   * 失敗しても例外を投げない——issue は既に保存済みで、意見マップが作れないことは記事そのものを
   * 捨てる理由にならない。理由は結果に載せて呼び出し元へ返す（レート上限だけは呼び出し元が
   * 打ち切りを判断できるよう区別する）。
   * @param issue - 保存済みの issue。
   * @param context - 生成時の補足情報（意見マップの調査にも同じ文脈を渡す）。
   * @returns 意見マップの結果と、作れたときはその立場（記事画像の選定に使う）。
   */
  private async attachOpinionMap(
    issue: Issue,
    context: string | null,
  ): Promise<{ attached: AttachedOpinionMap; stances: readonly Stance[] }> {
    try {
      const { opinionMap, diagnostics } = await this.opinionMaps.execute(
        { id: this.ids.next(), topicId: issue.id, context },
        // 通知は issue 側で 1 通にまとめる（1 記事あたり 2 通は出さない）。
        { notify: false },
      );
      return {
        attached: {
          generated: true,
          stanceCount: diagnostics.matched,
          rateLimited: false,
          error: null,
        },
        stances: opinionMap.stances,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      return {
        attached: {
          generated: false,
          stanceCount: 0,
          rateLimited: isRateLimitError(error),
          error: reason,
        },
        stances: [],
      };
    }
  }

  /**
   * 各ノードの出典から代表画像（og:image）を取り込む。
   *
   * 取りにいくのは**ノードごとに先頭の出典 1 件だけ**。画面が出すのは 1 枚なので、全出典を引くと
   * 1 記事で数十回の外部取得になり、生成が遅くなるわりに使われない。取得に失敗しても何もしない
   * （画像は無くてよい情報で、生成を落とす理由にならない）。
   * @param nodes - 画像を取り込む対象のノード（その場で書き換える）。
   */
  private async attachNodeImages(nodes: readonly CausalNodeCommand[]): Promise<void> {
    await Promise.all(
      nodes.map(async (node) => {
        const source = node.sources?.[0];
        if (!source || source.url.trim().length === 0) return;
        source.imageUrl = await this.ogImages.fetch(source.url);
      }),
    );
  }

  /**
   * 意見マップの立場から、記事の代表画像に使う 1 枚を選ぶ。
   *
   * **論点の中心に最も近い立場**（`positionValue` の絶対値が最小）の記事画像を選ぶ。どちらかに
   * 寄った立場の画像を看板にすると、記事そのものが偏って見えてしまうため。
   * @param stances - 生成できた意見マップの立場。
   * @param outlets - 媒体 ID → 表示名（クレジットに出す媒体名の解決に使う）。
   * @returns 画像 URL と**その出所**（媒体名・記事 URL）。どの記事からも取れなければ `null`。
   */
  private async pickHeroImage(
    stances: readonly Stance[],
  ): Promise<{ imageUrl: string; outletName: string; sourceUrl: string } | null> {
    const ordered = [...stances]
      .filter((stance) => stance.sourceUrl.trim().length > 0)
      .sort((a, b) => Math.abs(a.positionValue.value) - Math.abs(b.positionValue.value));
    for (const stance of ordered) {
      const imageUrl = await this.ogImages.fetch(stance.sourceUrl);
      if (imageUrl === null) continue;
      const outlet = await this.outlets.findById(stance.outletId);
      // 媒体名が引けないならクレジットを出せない＝画像も使わない（出所不明の画像は載せない）。
      if (outlet === null) continue;
      return { imageUrl, outletName: t(outlet.name, "ja"), sourceUrl: stance.sourceUrl };
    }
    return null;
  }

  /**
   * 意見マップの結果を通知に載せる 1 行にする。
   * @param opinion - 意見マップの結果（{@link AttachedOpinionMap}）。
   * @returns 「意見マップ: …」の 1 行。
   */
  private describeOpinion(opinion: AttachedOpinionMap): string {
    if (!opinion.generated)
      return `意見マップ: 生成できませんでした（${opinion.error ?? "理由不明"}）`;
    return `意見マップ: 立場 ${opinion.stanceCount} 件`;
  }

  /**
   * 生成された slug を許可形へ整え、既存と衝突しないよう連番を付ける。
   * @param candidate - 生成された slug 候補。
   * @param existing - 既存のイシュー（slug 衝突の判定に使う）。
   * @returns 使用可能な slug。
   */
  private uniqueSlug(candidate: string, existing: readonly Issue[]): string {
    const base =
      candidate
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "ai-draft";
    const taken = new Set(existing.map((issue) => issue.slug.value));
    if (!taken.has(base)) return base;
    for (let suffix = 2; ; suffix += 1) {
      const next = `${base}-${suffix}`;
      if (!taken.has(next)) return next;
    }
  }
}
