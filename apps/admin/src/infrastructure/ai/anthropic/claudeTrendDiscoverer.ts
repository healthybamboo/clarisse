// Node 専用: Claude API の web_search で「いまのトレンド」を拾うアダプタ。
// application の {@link TrendDiscoverer} を実装し、Anthropic 固有の呼び出し方をここに閉じる。
//
// 2 段構え: Phase A（調査）で web_search により実在の話題を集めて文章にし、Phase B（構造化）で
// structured outputs により候補リスト JSON にする。トレンドはライブ情報なので web_search が要る。
import type Anthropic from "@anthropic-ai/sdk";
import type {
  TrendCandidate,
  TrendDiscoverer,
  TrendDiscoveryRequest,
} from "../../../application/ports/trendDiscoverer.ts";
import { logAiCallError } from "../aiErrorLog.ts";
import { AiTrendListSchema, buildTrendListJsonSchema } from "../trend.schema.ts";
import {
  buildTrendResearchPrompt,
  buildTrendStructurePrompt,
  TREND_RESEARCH_SYSTEM_PROMPT,
  TREND_STRUCTURE_SYSTEM_PROMPT,
} from "../trendPrompt.ts";
import { buildSystem, createAnthropicClient, isSubscriptionToken } from "./anthropicClient.ts";

/** 調査フェーズの出力上限（文章の brief なので控えめ）。 */
const RESEARCH_MAX_TOKENS = 4000;
/** 構造化フェーズの出力上限（候補リスト JSON に十分）。 */
const STRUCTURE_MAX_TOKENS = 4000;
/** web 検索の実行回数上限（1 回の発見あたり）。サブスクのレート上限に当たりにくいよう控えめにする。 */
const WEB_SEARCH_MAX_USES = 3;
/** サーバ側ツールループが `pause_turn` で止まったときの再開上限。 */
const MAX_PAUSE_RESUMES = 4;

/**
 * Claude API を使った {@link TrendDiscoverer} の実装（web_search 対応）。
 *
 * web 検索は `web_search_20260209`（現行 Claude モデル向け）。適応的思考を有効にする。
 * DI コンテナからは registry 経由で組み立てるため `@injectable` は付けず、鍵を直接受ける。
 */
export class ClaudeTrendDiscoverer implements TrendDiscoverer {
  private readonly client: Anthropic;
  /** サブスクの OAuth トークンで叩くか（true なら system に Claude Code identity を足す）。 */
  private readonly usesOAuth: boolean;

  /**
   * @param apiKey - Anthropic API キー または サブスクの OAuth トークン。
   */
  constructor(apiKey: string) {
    this.client = createAnthropicClient(apiKey);
    this.usesOAuth = isSubscriptionToken(apiKey);
  }

  /**
   * いま話題の主題候補を拾う（調査 → 構造化の 2 段）。
   * @param request - 発見の条件（{@link TrendDiscoveryRequest}）。
   * @returns トレンド候補（{@link TrendCandidate}）の配列。
   * @throws {Error} API が拒否した・出力が切れた・JSON がスキーマに適合しない場合。
   */
  async discover(request: TrendDiscoveryRequest): Promise<TrendCandidate[]> {
    try {
      const brief = await this.research(request);
      return await this.structure(request, brief);
    } catch (error) {
      logAiCallError("trend-discover:anthropic", error);
      throw error;
    }
  }

  /**
   * Phase A: web_search で実在の話題を集め、文章の brief を得る。
   * @param request - 発見の条件。
   * @returns 調査文。
   * @throws {Error} API が生成を拒否した場合。
   */
  private async research(request: TrendDiscoveryRequest): Promise<string> {
    const messages: Anthropic.MessageParam[] = [
      { role: "user", content: buildTrendResearchPrompt(request) },
    ];
    const texts: string[] = [];

    for (let resume = 0; resume <= MAX_PAUSE_RESUMES; resume += 1) {
      const response = await this.client.messages.create({
        model: request.model,
        max_tokens: RESEARCH_MAX_TOKENS,
        system: buildSystem(this.usesOAuth, TREND_RESEARCH_SYSTEM_PROMPT),
        thinking: { type: "adaptive" },
        // effort は `output_config` の中に入れる。非対応モデル（Haiku 等）では渡さない。
        ...(request.effort ? { output_config: { effort: request.effort } } : {}),
        tools: [{ type: "web_search_20260209", name: "web_search", max_uses: WEB_SEARCH_MAX_USES }],
        messages,
      });
      if (response.stop_reason === "refusal") {
        throw new Error("AI がトレンド調査を拒否しました。");
      }
      for (const block of response.content) {
        if (block.type === "text" && block.text.trim().length > 0) texts.push(block.text);
      }
      if (response.stop_reason !== "pause_turn") break;
      messages.push({ role: "assistant", content: response.content });
    }
    return texts.join("\n").trim();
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
