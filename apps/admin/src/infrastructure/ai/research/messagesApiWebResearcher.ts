// Messages API のサーバツール web_search を使う {@link WebResearcher} 実装。
// 従量課金 API キー（sk-ant-api…）ではサーバツールが実結果を返すのでこの経路が最適
// （検索結果ブロックから URL・見出しを厳密に拾える）。サブスクの OAuth トークンでは検索が空になるため、
// その経路は代わりに {@link AgentSdkWebResearcher} を使う（{@link createWebResearcher} が振り分ける）。
import type Anthropic from "@anthropic-ai/sdk";
import {
  buildSystem,
  createAnthropicClient,
  isSubscriptionToken,
} from "../anthropic/anthropicClient.ts";
import { withoutAggregators } from "./sourcePolicy.ts";
import type {
  ResearchedSource,
  WebResearcher,
  WebResearchRequest,
  WebResearchResult,
} from "./webResearcher.ts";

/** サーバ側ツールループが `pause_turn` で止まったときの再開上限（無限ループ防止）。 */
const MAX_PAUSE_RESUMES = 4;

/**
 * Messages API のサーバツール web_search でリサーチする {@link WebResearcher}。
 *
 * 適応的思考を有効にし、`web_search_20260209`（現行モデル向け）で実在記事を集める。`pause_turn` で
 * 分割されたら同じ会話を積み直して自動再開する。テキスト（ブリーフ）と検索結果（実在 URL）を蓄積し、
 * URL で重複排除して返す。
 */
export class MessagesApiWebResearcher implements WebResearcher {
  private readonly client: Anthropic;
  /** サブスクの OAuth トークンで叩くか（true なら system に Claude Code identity を足す）。 */
  private readonly usesOAuth: boolean;

  /**
   * @param credential - Anthropic の API キー（または OAuth トークン）。
   */
  constructor(credential: string) {
    this.client = createAnthropicClient(credential);
    this.usesOAuth = isSubscriptionToken(credential);
  }

  /**
   * web_search で主題を調べ、出典つきブリーフと実在ソースを返す。
   * @param request - リサーチの依頼（{@link WebResearchRequest}）。
   * @returns ブリーフと実在ソース（{@link WebResearchResult}）。
   * @throws {Error} API がリサーチを拒否した・出力が途中で切れた・ブリーフが空だった場合。
   */
  async research(request: WebResearchRequest): Promise<WebResearchResult> {
    const messages: Anthropic.MessageParam[] = [{ role: "user", content: request.userPrompt }];
    const texts: string[] = [];
    const sources: ResearchedSource[] = [];

    for (let resume = 0; resume <= MAX_PAUSE_RESUMES; resume += 1) {
      const response = await this.client.messages.create({
        model: request.model,
        max_tokens: 8000,
        system: buildSystem(this.usesOAuth, request.systemPrompt),
        thinking: { type: "adaptive" },
        // effort は `output_config` の中に入れる。非対応モデル（Haiku 等）では渡さない。
        ...(request.effort ? { output_config: { effort: request.effort } } : {}),
        tools: [{ type: "web_search_20260209", name: "web_search", max_uses: request.maxSearches }],
        messages,
      });

      if (response.stop_reason === "refusal") {
        throw new Error("AI がリサーチを拒否しました。主題を見直してください。");
      }
      // 出力上限で切れた回は、思考だけ消費してブリーフが空になりうる。無言で次段へ渡さない。
      if (response.stop_reason === "max_tokens") {
        throw new Error("AI のリサーチ出力が長すぎて途中で切れました。");
      }
      this.collect(response, texts, sources);

      if (response.stop_reason !== "pause_turn") break;
      // サーバ側ツールループが途中で止まった。同じ会話を送り直すと自動で再開する。
      messages.push({ role: "assistant", content: response.content });
    }

    const brief = texts.join("\n").trim();
    // 空のブリーフを返すと、次段は「材料が無い」ことに気づけないまま空振りする（＝エラー無しで
    // 成果 0 件）。契約どおりここで落として、原因を呼び出し側に見せる。
    if (brief.length === 0) {
      throw new Error("AI のリサーチ応答が空でした。");
    }
    // ポータルの転載は原典ではないので引用候補から外す（プロンプトでも指示しているが、
    // 守られなかった場合にそのまま引用されてしまうため、ここでも落とす）。
    return { brief, sources: withoutAggregators(this.dedupe(sources)) };
  }

  /**
   * 1 応答からテキストと web 検索結果（実在 URL）を取り出して蓄積する。
   * @param response - Claude の応答。
   * @param texts - テキストの蓄積先。
   * @param sources - 取得ソースの蓄積先。
   */
  private collect(response: Anthropic.Message, texts: string[], sources: ResearchedSource[]): void {
    for (const block of response.content) {
      if (block.type === "text" && block.text.trim().length > 0) {
        texts.push(block.text);
      } else if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
        for (const result of block.content) {
          if (result.type === "web_search_result") {
            sources.push({ url: result.url, title: result.title });
          }
        }
      }
    }
  }

  /**
   * 取得ソースを URL で重複排除する（初出順・先勝ち）。
   * @param sources - 取得ソース（重複を含みうる）。
   * @returns URL がユニークなソース列。
   */
  private dedupe(sources: readonly ResearchedSource[]): ResearchedSource[] {
    const seen = new Set<string>();
    const out: ResearchedSource[] = [];
    for (const s of sources) {
      if (!seen.has(s.url)) {
        seen.add(s.url);
        out.push(s);
      }
    }
    return out;
  }
}
