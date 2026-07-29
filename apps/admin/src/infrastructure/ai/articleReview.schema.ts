// 記事採点の structured outputs スキーマ（プロバイダ非依存の JSON Schema）と、応答を再検証する zod。
import { z } from "zod";

/**
 * 採点結果の JSON Schema（structured outputs 用）。
 *
 * 点数は 0–100 の整数に固定する（小数や 5 段階を返されると閾値の意味が変わってしまう）。
 */
export const ARTICLE_REVIEW_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: ["score", "notes"],
  properties: {
    score: {
      type: "integer",
      minimum: 0,
      maximum: 100,
      description: "Overall quality score for publishing as-is.",
    },
    notes: {
      type: "string",
      description:
        "What must be fixed before publishing, in Japanese. Be specific and concise; do not praise.",
    },
  },
};

/** モデル出力（採点結果）を検証する zod スキーマ。 */
export const AiArticleReviewSchema = z.object({
  score: z.number().int().min(0).max(100),
  notes: z.string(),
});
