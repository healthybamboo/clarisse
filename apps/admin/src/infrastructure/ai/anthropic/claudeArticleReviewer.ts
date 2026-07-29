// Node 専用: Claude API で生成記事を採点するアダプタ。application の {@link ArticleReviewer} を
// 実装し、Anthropic 固有の呼び出し方をここに閉じる。web 検索は使わない（読んで判断するだけ）。
import type Anthropic from "@anthropic-ai/sdk";
import type {
  ArticleReviewer,
  ArticleReviewRequest,
  ArticleReviewScore,
} from "../../../application/ports/articleReviewer.ts";
import { logAiCallError } from "../aiErrorLog.ts";
import { AiArticleReviewSchema, ARTICLE_REVIEW_JSON_SCHEMA } from "../articleReview.schema.ts";
import { ARTICLE_REVIEW_SYSTEM_PROMPT, buildArticleReviewPrompt } from "../articleReviewPrompt.ts";
import { buildSystem, createAnthropicClient, isSubscriptionToken } from "./anthropicClient.ts";

/** 出力上限（点数と短い講評だけなので控えめ）。 */
const MAX_TOKENS = 2000;

/**
 * Claude API を使った {@link ArticleReviewer} の実装。
 *
 * 適応的思考を有効にし、structured outputs で点数と講評を受け取る。DI コンテナからは registry 経由で
 * 組み立てるため `@injectable` は付けず、鍵を直接受ける（他の Anthropic アダプタと同じ）。
 */
export class ClaudeArticleReviewer implements ArticleReviewer {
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
   * 記事を採点する。
   * @param request - 採点の依頼（{@link ArticleReviewRequest}）。
   * @returns 点数と講評（{@link ArticleReviewScore}）。
   * @throws {Error} API が拒否した・出力が切れた・JSON がスキーマに適合しない場合。
   */
  async review(request: ArticleReviewRequest): Promise<ArticleReviewScore> {
    try {
      const response = await this.client.messages.create({
        model: request.model,
        max_tokens: MAX_TOKENS,
        system: buildSystem(this.usesOAuth, ARTICLE_REVIEW_SYSTEM_PROMPT),
        thinking: { type: "adaptive" },
        output_config: {
          format: { type: "json_schema", schema: ARTICLE_REVIEW_JSON_SCHEMA },
          // effort も `output_config` の中。非対応モデル（Haiku 等）では渡さない。
          ...(request.effort ? { effort: request.effort } : {}),
        },
        messages: [{ role: "user", content: buildArticleReviewPrompt(request.subject) }],
      });

      if (response.stop_reason === "refusal") {
        throw new Error("AI が採点を拒否しました。");
      }
      if (response.stop_reason === "max_tokens") {
        throw new Error("AI の採点結果が長すぎて途中で切れました。");
      }
      const text = response.content.find((block) => block.type === "text")?.text;
      if (!text) {
        throw new Error("AI の応答にテキストが含まれていません。");
      }
      return AiArticleReviewSchema.parse(JSON.parse(text));
    } catch (error) {
      logAiCallError("article-review", error);
      throw error;
    }
  }
}
