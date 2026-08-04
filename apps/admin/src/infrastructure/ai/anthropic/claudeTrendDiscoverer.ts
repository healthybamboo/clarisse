// Node 専用: Claude で「いまのトレンド」を拾うアダプタ。
// application の {@link TrendDiscoverer} を実装し、Anthropic 固有の呼び出し方をここに閉じる。
//
// 2 段構え: Phase A（調査）で web 検索により実在の話題を集めて文章にし、Phase B（構造化）で
// structured outputs により候補リスト JSON にする。トレンドはライブ情報なので web 検索が要る。
//
// **Phase A は {@link WebResearcher} に委譲する**（イシュー生成・意見マップ生成と同じ）。ここで
// Messages API のサーバツール web_search を直に叩くと、サブスク（Pro/Max）の OAuth トークンでは
// 検索が空を返し、Phase B が「実在の話題が無い」と正しく判断して候補 0 件になる——エラーは出ない
// ので、運用からは「AI が候補を返さない」としか見えない。経路の差し替えは researcher が持つ。
import type Anthropic from "@anthropic-ai/sdk";
import type {
  TrendCandidate,
  TrendDiscoverer,
  TrendDiscovery,
  TrendDiscoveryRequest,
} from "../../../application/ports/trendDiscoverer.ts";
import { logAiCallError } from "../aiErrorLog.ts";
import type { WebResearcher, WebResearchResult } from "../research/webResearcher.ts";
import { AiTrendListSchema, buildTrendListJsonSchema } from "../trend.schema.ts";
import {
  buildTrendResearchPrompt,
  buildTrendStructurePrompt,
  TREND_RESEARCH_SYSTEM_PROMPT,
  TREND_STRUCTURE_SYSTEM_PROMPT,
} from "../trendPrompt.ts";
import { buildSystem, createAnthropicClient, isSubscriptionToken } from "./anthropicClient.ts";

/** 構造化フェーズの出力上限（候補リスト JSON に十分）。 */
const STRUCTURE_MAX_TOKENS = 4000;
/** web 検索の実行回数上限（1 回の発見あたり）。サブスクのレート上限に当たりにくいよう控えめにする。 */
const WEB_SEARCH_MAX_USES = 3;

/**
 * Claude を使った {@link TrendDiscoverer} の実装。
 *
 * Phase A の web 検索は {@link WebResearcher} に委譲する（サブスクは Agent SDK、API キーは Messages
 * API のサーバツール）。適応的思考を有効にする。
 * DI コンテナからは registry 経由で組み立てるため `@injectable` は付けず、鍵と researcher を直接受ける。
 */
export class ClaudeTrendDiscoverer implements TrendDiscoverer {
  private readonly client: Anthropic;
  /** サブスクの OAuth トークンで叩くか（true なら system に Claude Code identity を足す）。 */
  private readonly usesOAuth: boolean;

  /**
   * @param apiKey - Anthropic API キー または サブスクの OAuth トークン。
   * @param researcher - Phase A の web リサーチを担う {@link WebResearcher}（経路は資格情報で決まる）。
   */
  constructor(
    apiKey: string,
    private readonly researcher: WebResearcher,
  ) {
    this.client = createAnthropicClient(apiKey);
    this.usesOAuth = isSubscriptionToken(apiKey);
  }

  /**
   * いま話題の主題候補を拾う（調査 → 構造化の 2 段）。
   * @param request - 発見の条件（{@link TrendDiscoveryRequest}）。
   * @returns 候補と、調査が拾った出典の数（{@link TrendDiscovery}）。
   * @throws {Error} 調査が実在ソースを 1 件も拾えなかった・API が拒否した・出力が切れた・
   *   JSON がスキーマに適合しない場合。
   */
  async discover(request: TrendDiscoveryRequest): Promise<TrendDiscovery> {
    try {
      const research = await this.research(request);
      const candidates = await this.structure(request, research.brief);
      return { candidates, sourceCount: research.sources.length };
    } catch (error) {
      logAiCallError("trend-discover:anthropic", error);
      throw error;
    }
  }

  /**
   * Phase A: {@link WebResearcher} に委譲して実在の話題を集める。
   *
   * **出典を 1 件も拾えなかった回はここで落とす。** 空のブリーフをそのまま構造化に渡すと、モデルは
   * 指示どおり「実在の話題が無い」と判断して候補 0 件を返し、エラーも無いまま静かに空振りする。
   * 検索経路の不調（資格情報・ネットワーク・レート上限）を、抽出の失敗として運用に見せる。
   * @param request - 発見の条件。
   * @returns 調査結果（{@link WebResearchResult}）。
   * @throws {Error} リサーチが拒否された・経路が利用不能・出典が 0 件だった場合。
   */
  private async research(request: TrendDiscoveryRequest): Promise<WebResearchResult> {
    const result = await this.researcher.research({
      model: request.model,
      effort: request.effort,
      systemPrompt: TREND_RESEARCH_SYSTEM_PROMPT,
      userPrompt: buildTrendResearchPrompt(request),
      maxSearches: WEB_SEARCH_MAX_USES,
    });
    if (result.sources.length === 0) {
      throw new Error(
        "web 検索が実在の記事を 1 件も返しませんでした（AI の資格情報・検索経路を確認してください）。",
      );
    }
    return result;
  }

  /**
   * Phase B: brief を structured outputs で候補リストにして写す。
   * @param request - 発見の条件。
   * @param brief - 調査フェーズの文章。
   * @returns トレンド候補の配列。
   * @throws {Error} API が拒否した・出力が切れた・JSON がスキーマに適合しない場合。
   */
  private async structure(
    request: TrendDiscoveryRequest,
    brief: string,
  ): Promise<TrendCandidate[]> {
    const response = await this.client.messages.create({
      model: request.model,
      max_tokens: STRUCTURE_MAX_TOKENS,
      system: buildSystem(this.usesOAuth, TREND_STRUCTURE_SYSTEM_PROMPT),
      thinking: { type: "adaptive" },
      output_config: {
        format: { type: "json_schema", schema: buildTrendListJsonSchema(request.categories) },
        // effort も `output_config` の中。非対応モデル（Haiku 等）では渡さない。
        ...(request.effort ? { effort: request.effort } : {}),
      },
      messages: [{ role: "user", content: buildTrendStructurePrompt(request, brief) }],
    });
    if (response.stop_reason === "refusal") {
      throw new Error("AI がトレンドの整形を拒否しました。");
    }
    if (response.stop_reason === "max_tokens") {
      throw new Error("AI の出力が長すぎて途中で切れました。件数を減らしてください。");
    }
    const text = response.content.find((block) => block.type === "text")?.text;
    if (!text) {
      throw new Error("AI の応答にテキストが含まれていません。");
    }
    return AiTrendListSchema.parse(JSON.parse(text)).trends;
  }
}
