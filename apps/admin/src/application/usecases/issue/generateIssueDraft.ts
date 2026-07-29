import { type Issue, NodePosition, PublishStatus } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IdGenerator } from "../../ports/idGenerator.ts";
import type { IssueDraftGeneratorRegistry } from "../../ports/issueDraftGeneratorRegistry.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { resolveEffort } from "../aiSettings/aiEffort.ts";
import type { GetAiSettings } from "../aiSettings/getAiSettings.ts";
import { NotificationEvent } from "../notification/notificationEvent.ts";
import type { NotifyEvent } from "../notification/notifyEvent.ts";
import { appendGeneratedBranch } from "./generatedCausalTree.ts";
import type { IssueGenerationCommand } from "./issueGenerationCommand.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";
import type { CausalEdgeCommand, CausalNodeCommand } from "./newIssueCommand.ts";

/**
 * AI が生成した下書きを Issue として保存するユースケース。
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
  ) {}

  /**
   * 主題から下書きを生成して保存し、作成した Issue を返す。
   * @param command - interface 層で検証済みの生成条件（{@link IssueGenerationCommand}）。
   * @returns 作成した {@link Issue}（下書き）。
   * @throws {IssueValidationError} 生成物がドメイン不変条件を満たさない場合。
   * @throws {Error} 使えるプロバイダが無い・生成に失敗した・同じ ID の Issue が既に存在する場合。
   */
  async execute(command: IssueGenerationCommand): Promise<Issue> {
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

    const existing = await this.repository.findAll();
    const issue = this.inputMapper.map({
      id: command.id,
      slug: this.uniqueSlug(draft.slug, existing),
      categoryId: command.categoryId,
      title: draft.title,
      lead: draft.lead,
      status: PublishStatus.Draft,
      publishedAt: null,
      heroImageUrl: null,
      causalMap: { nodes, edges },
    });
    if (!issue.isValid()) {
      throw new IssueValidationError(issue);
    }
    if (existing.some((i) => i.id === issue.id)) {
      throw new Error(`issue already exists: ${issue.id}`);
    }
    await this.repository.save(issue);
    await this.notify.execute(
      NotificationEvent.AiGenerationCompleted,
      `[Clarisse] AI 生成が完了しました（イシューの下書き）\n${t(issue.title, "ja")}\n/issues/${issue.id}/edit`,
    );
    return issue;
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
