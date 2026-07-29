import {
  deriveBucket,
  OpinionAxis,
  OpinionMap,
  type Outlet,
  PositionValue,
  PublishStatus,
  Stance,
} from "@clarisse/domain";
import { type I18nText, t } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IdGenerator } from "../../ports/idGenerator.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { OpinionMapDraftGeneratorRegistry } from "../../ports/opinionMapDraftGeneratorRegistry.ts";
import type { OpinionMapPublisher } from "../../ports/opinionMapPublisher.ts";
import type { OpinionMapRepository } from "../../ports/opinionMapRepository.ts";
import type { OutletRepository } from "../../ports/outletRepository.ts";
import type { UrlReachabilityChecker } from "../../ports/urlReachabilityChecker.ts";
import { DEFAULT_AI_EFFORT, resolveEffort } from "../aiSettings/aiEffort.ts";
import { AiProvider } from "../aiSettings/aiProvider.ts";
import type { GetAiSettings } from "../aiSettings/getAiSettings.ts";
import { NotificationEvent } from "../notification/notificationEvent.ts";
import type { NotifyEvent } from "../notification/notifyEvent.ts";
import type { OpinionMapGenerationCommand } from "./opinionMapGenerationCommand.ts";
import { OpinionMapValidationError } from "./opinionMapValidationError.ts";

/**
 * 設定が Anthropic 以外のときに使う既定の Anthropic モデル（意見マップ生成は Anthropic 専用）。
 * カタログ（`AI_MODEL_CATALOG`）の Anthropic 先頭＝現行 Opus と揃える。
 */
const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5";

/**
 * 意見マップ生成での立場の採否内訳（なぜ立場が空/少ないかを画面で説明するための診断）。
 * @property proposed - AI が提案した立場の総数。
 * @property matched - 実際に採用した立場数（登録媒体に一致・URL あり・重複なし）。
 * @property unmatchedOutlets - 登録媒体に一致しなかった AI の媒体名（媒体マスタ未登録の疑い）。
 * @property droppedNoUrl - 出典 URL が空で捨てた数。
 * @property droppedDuplicate - 同一媒体の重複で捨てた数。
 * @property droppedBrokenUrl - 出典 URL が到達不可（リンク切れ）で捨てた数。
 */
export interface OpinionGenerationDiagnostics {
  proposed: number;
  matched: number;
  unmatchedOutlets: string[];
  droppedNoUrl: number;
  droppedDuplicate: number;
  droppedBrokenUrl: number;
}

/**
 * 意見マップ生成の結果。
 * @property opinionMap - 作成した意見マップ（下書き）。立場は 0 件でもよい（無理に埋めない）。
 * @property diagnostics - 立場の採否内訳（{@link OpinionGenerationDiagnostics}）。
 */
export interface OpinionMapGenerationResult {
  opinionMap: OpinionMap;
  diagnostics: OpinionGenerationDiagnostics;
}

/**
 * AI が生成した意見マップの下書きを保存するユースケース。
 *
 * 意見マップ生成は「各媒体が論点をどう報じているか」の web リサーチが要るため Anthropic 専用
 * （{@link OpinionMapDraftGeneratorRegistry} が鍵を解決）。生成ポートは ID を持たない構造だけを返す。
 * 立場の媒体は登録済み Outlet（媒体マスタ）に照合し、一致しないものは捨てる（捏造媒体を作らない）。
 * ID の採番・`bucket` の導出（{@link deriveBucket}）・媒体一意性の担保はここで行い、保存前に
 * {@link OpinionMap.isValid} で検証する。生成物は必ず**下書き**（{@link PublishStatus.Draft}）にする。
 * 保存できたら {@link NotifyEvent} で「生成が終わった」を通知する（購読していなければ何も起きない。
 * 通知の失敗で生成結果は捨てない）。
 */
@injectable()
export class GenerateOpinionMapDraft {
  constructor(
    @inject(TOKENS.OPINION_MAP_REPOSITORY) private readonly repository: OpinionMapRepository,
    @inject(TOKENS.OPINION_MAP_PUBLISHER) private readonly publisher: OpinionMapPublisher,
    @inject(TOKENS.OPINION_MAP_DRAFT_GENERATOR_REGISTRY)
    private readonly registry: OpinionMapDraftGeneratorRegistry,
    @inject(TOKENS.OUTLET_REPOSITORY) private readonly outlets: OutletRepository,
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository,
    @inject(TOKENS.GET_AI_SETTINGS) private readonly settings: GetAiSettings,
    @inject(TOKENS.URL_REACHABILITY_CHECKER) private readonly links: UrlReachabilityChecker,
    @inject(TOKENS.ID_GENERATOR) private readonly ids: IdGenerator,
    @inject(TOKENS.NOTIFY_EVENT) private readonly notify: NotifyEvent,
  ) {}

  /**
   * 論点から意見マップの下書きを生成して保存し、作成した意見マップを返す。
   * @param command - interface 層で検証済みの生成条件（{@link OpinionMapGenerationCommand}）。
   * @param options.notify - 完了通知を出すなら `true`（既定）。**イシュー生成から呼ぶときは `false`**
   *   （1 記事あたり「下書き」「意見マップ」で 2 通届いてしまうため、呼び出し元が 1 通にまとめる）。
   * @returns 作成した意見マップ（下書き）と、立場の採否内訳（{@link OpinionMapGenerationResult}）。
   * @throws {Error} Anthropic のキーが無い・トピックが存在しない・生成に失敗した場合。
   * @throws {OpinionMapValidationError} 生成物がドメイン不変条件を満たさない場合。
   */
  async execute(
    command: OpinionMapGenerationCommand,
    options?: { notify?: boolean },
  ): Promise<OpinionMapGenerationResult> {
    const generator = await this.registry.find();
    if (!generator) {
      throw new Error(
        "意見マップの AI 生成には Anthropic の API キーが必要です。設定画面で登録してください。",
      );
    }
    const issue = await this.issues.findById(command.topicId);
    if (!issue) {
      throw new Error(`トピックが見つかりません: ${command.topicId}`);
    }
    if (issue.focalEventId === null) {
      throw new Error(`トピックに焦点事象が設定されていません: ${command.topicId}`);
    }

    const { effective } = await this.settings.execute();
    const model =
      effective && effective.provider === AiProvider.Anthropic
        ? effective.model
        : DEFAULT_ANTHROPIC_MODEL;

    const outlets = await this.outlets.findAll();
    const byName = this.indexByName(outlets);

    const draft = await generator.generate({
      model,
      // 意見マップは常に Anthropic で生成する。設定が別プロバイダなら深さだけ引き継ぐ。
      effort: resolveEffort(AiProvider.Anthropic, model, effective?.effort ?? DEFAULT_AI_EFFORT),
      topicTitle: t(issue.title, "ja"),
      context: command.context,
      outlets: outlets.map((o) => ({ id: o.id, name: t(o.name, "ja") })),
    });

    // 立場は「登録済み媒体に一致・URL あり・媒体重複なし・出典リンクが生きている」だけ採用する。
    // 捨てた理由は診断に集める（なぜ立場が空/少ないかを画面で説明できるように）。捏造はしない。
    // まず媒体一致・URL 有無・重複で候補を絞り、残った候補の出典 URL を並行で到達性チェックして、
    // リンク切れ（404 等）を弾く（切れたリンクを配信しないため）。
    const usedOutlets = new Set<string>();
    const unmatchedOutlets: string[] = [];
    let droppedNoUrl = 0;
    let droppedDuplicate = 0;
    const candidates: {
      outletId: string;
      sourceUrl: string;
      positionValue: number;
      oneLine: I18nText;
    }[] = [];
    for (const gen of draft.stances) {
      const outlet = byName.get(gen.outletName.trim().toLowerCase());
      if (!outlet) {
        unmatchedOutlets.push(gen.outletName.trim());
        continue;
      }
      if (gen.sourceUrl.trim().length === 0) {
        droppedNoUrl += 1;
        continue;
      }
      if (usedOutlets.has(outlet.id)) {
        droppedDuplicate += 1;
        continue;
      }
      usedOutlets.add(outlet.id);
      candidates.push({
        outletId: outlet.id,
        sourceUrl: gen.sourceUrl.trim(),
        positionValue: gen.positionValue,
        oneLine: gen.oneLine,
      });
    }

    const reachable = await Promise.all(candidates.map((c) => this.links.isReachable(c.sourceUrl)));
    const stances: Stance[] = [];
    let droppedBrokenUrl = 0;
    candidates.forEach((c, i) => {
      if (!reachable[i]) {
        droppedBrokenUrl += 1;
        return;
      }
      const positionValue = PositionValue.of(c.positionValue);
      stances.push(
        new Stance({
          id: this.ids.next(),
          outletId: c.outletId,
          articleId: null,
          positionValue,
          bucket: deriveBucket(positionValue),
          oneLine: c.oneLine,
          sourceUrl: c.sourceUrl,
        }),
      );
    });

    const opinionMap = new OpinionMap({
      id: command.id,
      eventId: issue.focalEventId,
      axis: new OpinionAxis({ leftPole: draft.leftPole, rightPole: draft.rightPole }),
      stances,
      status: PublishStatus.Draft,
    });
    if (!opinionMap.isValid()) {
      throw new OpinionMapValidationError(opinionMap);
    }

    // 意見マップは 1 issue につき 1 つ。再生成では既存を置き換えるため、この事象の既存マップを
    // D1 から取り下げてから編集元で削除し、新しい下書きを保存する（D1 に旧マップが残らないように）。
    for (const existing of await this.repository.findByEvent(issue.focalEventId)) {
      await this.publisher.unpublish(existing.id);
      await this.repository.delete(existing.id);
    }
    await this.repository.save(opinionMap);
    if (options?.notify !== false) {
      await this.notify.execute(
        NotificationEvent.AiGenerationCompleted,
        `[Clarisse] AI 生成が完了しました（意見マップ）\n${t(issue.title, "ja")}\n立場 ${stances.length} 件 / AI 提案 ${draft.stances.length} 件\n/issues/${issue.id}/edit?tab=opinion`,
      );
    }
    return {
      opinionMap,
      diagnostics: {
        proposed: draft.stances.length,
        matched: stances.length,
        unmatchedOutlets,
        droppedNoUrl,
        droppedDuplicate,
        droppedBrokenUrl,
      },
    };
  }

  /**
   * 媒体を「名前（EN/JA。小文字化）→ Outlet」の索引にする（AI の返す媒体名を ID へ照合するため）。
   * @param outlets - 登録済みの媒体。
   * @returns 名前をキーにした {@link Outlet} の索引。
   */
  private indexByName(outlets: readonly Outlet[]): Map<string, Outlet> {
    const byName = new Map<string, Outlet>();
    for (const outlet of outlets) {
      byName.set(t(outlet.name, "ja").trim().toLowerCase(), outlet);
      byName.set(t(outlet.name, "en").trim().toLowerCase(), outlet);
    }
    return byName;
  }
}
