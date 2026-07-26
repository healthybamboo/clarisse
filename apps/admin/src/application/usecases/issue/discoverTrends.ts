import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { TrendCandidate } from "../../ports/trendDiscoverer.ts";
import type { TrendDiscovererRegistry } from "../../ports/trendDiscovererRegistry.ts";
import { defaultModelFor } from "../aiSettings/aiModelCatalog.ts";
import { AiProvider } from "../aiSettings/aiProvider.ts";
import type { GetAiSettings } from "../aiSettings/getAiSettings.ts";

/** 一度に拾うトレンド候補の目安数。 */
const DISCOVER_COUNT = 6;

/**
 * いま話題のニュース主題を Web 検索で拾うユースケース（トレンドから作る導線の入口）。
 *
 * トレンド取得はライブ検索が要るので **Anthropic の web_search** で行う（生成本体のプロバイダ設定とは
 * 独立）。使うモデルは、設定の実効プロバイダが Anthropic ならそのモデル、そうでなければ Anthropic の
 * 既定モデル。編集者はここで得た候補から 1 つ選んで、通常の生成へ渡す。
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
   * @throws {Error} Web 検索対応のキー（Anthropic）が無い・発見に失敗した場合。
   */
  async execute(): Promise<TrendCandidate[]> {
    const discoverer = await this.registry.find();
    if (!discoverer) {
      throw new Error(
        "トレンド取得には Anthropic の API キーが必要です（いまの話題を Web 検索で拾うため）。",
      );
    }
    const { effective } = await this.settings.execute();
    const model =
      effective?.provider === AiProvider.Anthropic
        ? effective.model
        : defaultModelFor(AiProvider.Anthropic);
    return discoverer.discover({ model, count: DISCOVER_COUNT });
  }
}
