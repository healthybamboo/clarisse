import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { TrendCandidate } from "../../ports/trendDiscoverer.ts";
import type { TrendDiscovererRegistry } from "../../ports/trendDiscovererRegistry.ts";
import { resolveEffort } from "../aiSettings/aiEffort.ts";
import { AiProvider } from "../aiSettings/aiProvider.ts";
import type { GetAiSettings } from "../aiSettings/getAiSettings.ts";

/** 一度に拾うトレンド候補の目安数。 */
const DISCOVER_COUNT = 6;

/** プロバイダの表示名（未対応エラーの文言に使う）。 */
const PROVIDER_LABEL: Readonly<Record<AiProvider, string>> = {
  [AiProvider.Anthropic]: "Anthropic",
  [AiProvider.OpenAI]: "OpenAI",
  [AiProvider.Gemini]: "Gemini",
};

/**
 * いま話題のニュース主題を Web 検索で拾うユースケース（トレンドから作る導線の入口）。
 *
 * 取得は**設定の実効プロバイダ**の Web 検索で行う（OpenAI = Responses の web_search、Anthropic =
 * web_search）。Web 検索に未対応のプロバイダ（現状 Gemini）や鍵未設定なら、その旨のエラーを返す。
 * 編集者はここで得た候補から 1 つ選んで、通常の生成へ渡す。
 */
@injectable()
export class DiscoverTrends {
  constructor(
    @inject(TOKENS.TREND_DISCOVERER_REGISTRY) private readonly registry: TrendDiscovererRegistry,
    @inject(TOKENS.GET_AI_SETTINGS) private readonly settings: GetAiSettings,
  ) {}

  /**
   * いま話題の主題候補を拾う。
   * @returns トレンド候補（{@link TrendCandidate}）の配列。
   * @throws {Error} 使える AI プロバイダが無い・そのプロバイダが Web 検索に未対応の場合。
   */
  async execute(): Promise<TrendCandidate[]> {
    const { effective } = await this.settings.execute();
    if (!effective) {
      throw new Error("使える AI プロバイダがありません（API キーが未設定です）。");
    }
    const discoverer = await this.registry.find(effective.provider);
    if (!discoverer) {
      throw new Error(
        `${PROVIDER_LABEL[effective.provider]} はトレンド取得（Web 検索）に未対応です。` +
          "設定で OpenAI か Anthropic を選んでください。",
      );
    }
    return discoverer.discover({
      model: effective.model,
      effort: resolveEffort(effective.provider, effective.model, effective.effort),
      count: DISCOVER_COUNT,
    });
  }
}
