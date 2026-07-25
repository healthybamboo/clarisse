import {
  deriveBucket,
  OpinionAxis,
  OpinionMap,
  type Outlet,
  PositionValue,
  PublishStatus,
  Stance,
} from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IdGenerator } from "../../ports/idGenerator.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { OpinionMapDraftGeneratorRegistry } from "../../ports/opinionMapDraftGeneratorRegistry.ts";
import type { OpinionMapRepository } from "../../ports/opinionMapRepository.ts";
import type { OutletRepository } from "../../ports/outletRepository.ts";
import { AiProvider } from "../aiSettings/aiProvider.ts";
import type { GetAiSettings } from "../aiSettings/getAiSettings.ts";
import type { OpinionMapGenerationCommand } from "./opinionMapGenerationCommand.ts";
import { OpinionMapValidationError } from "./opinionMapValidationError.ts";

/** 設定が Anthropic 以外のときに使う既定の Anthropic モデル（意見マップ生成は Anthropic 専用）。 */
const DEFAULT_ANTHROPIC_MODEL = "claude-opus-4-8";

/**
 * AI が生成した意見マップの下書きを保存するユースケース。
 *
 * 意見マップ生成は「各媒体が論点をどう報じているか」の web リサーチが要るため Anthropic 専用
 * （{@link OpinionMapDraftGeneratorRegistry} が鍵を解決）。生成ポートは ID を持たない構造だけを返す。
 * 立場の媒体は登録済み Outlet（媒体マスタ）に照合し、一致しないものは捨てる（捏造媒体を作らない）。
 * ID の採番・`bucket` の導出（{@link deriveBucket}）・媒体一意性の担保はここで行い、保存前に
 * {@link OpinionMap.isValid} で検証する。生成物は必ず**下書き**（{@link PublishStatus.Draft}）にする。
 */
@injectable()
export class GenerateOpinionMapDraft {
  constructor(
    @inject(TOKENS.OPINION_MAP_REPOSITORY) private readonly repository: OpinionMapRepository,
    @inject(TOKENS.OPINION_MAP_DRAFT_GENERATOR_REGISTRY)
    private readonly registry: OpinionMapDraftGeneratorRegistry,
    @inject(TOKENS.OUTLET_REPOSITORY) private readonly outlets: OutletRepository,
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository,
    @inject(TOKENS.GET_AI_SETTINGS) private readonly settings: GetAiSettings,
    @inject(TOKENS.ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  /**
   * 論点から意見マップの下書きを生成して保存し、作成した意見マップを返す。
   * @param command - interface 層で検証済みの生成条件（{@link OpinionMapGenerationCommand}）。
   * @returns 作成した {@link OpinionMap}（下書き）。
   * @throws {Error} Anthropic のキーが無い・トピックが存在しない・生成に失敗した場合。
   * @throws {OpinionMapValidationError} 生成物がドメイン不変条件を満たさない場合。
   */
  async execute(command: OpinionMapGenerationCommand): Promise<OpinionMap> {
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
      topicTitle: t(issue.title, "ja"),
      question: command.question,
      context: command.context,
      outlets: outlets.map((o) => ({ id: o.id, name: t(o.name, "ja") })),
    });

    const stances: Stance[] = [];
    const usedOutlets = new Set<string>();
    for (const gen of draft.stances) {
      const outlet = byName.get(gen.outletName.trim().toLowerCase());
      // 登録済み媒体に一致しない・URL 空・同一媒体の重複は捨てる（媒体一意性と閉包を守る）。
      if (!outlet || usedOutlets.has(outlet.id) || gen.sourceUrl.trim().length === 0) continue;
      usedOutlets.add(outlet.id);
      const positionValue = PositionValue.of(gen.positionValue);
      stances.push(
        new Stance({
          id: this.ids.next(),
          outletId: outlet.id,
          articleId: null,
          positionValue,
          bucket: deriveBucket(positionValue),
          oneLine: gen.oneLine,
          sourceUrl: gen.sourceUrl,
        }),
      );
    }

    const opinionMap = new OpinionMap({
      id: command.id,
      eventId: issue.focalEventId,
      regionId: command.regionId,
      question: draft.question,
      axis: new OpinionAxis({ leftPole: draft.leftPole, rightPole: draft.rightPole }),
      stances,
      status: PublishStatus.Draft,
    });
    if (!opinionMap.isValid()) {
      throw new OpinionMapValidationError(opinionMap);
    }
    await this.repository.save(opinionMap);
    return opinionMap;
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
