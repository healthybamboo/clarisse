// トレンド候補リストの structured outputs スキーマ（プロバイダ非依存の JSON Schema）と、
// 応答をさらに検証する zod スキーマ。生成本体の issueDraft.schema と同じ思想で、モデル出力は
// JSON Schema で型付け → zod で再検証する。
import { z } from "zod";

/**
 * トレンド候補リストの JSON Schema（structured outputs 用）。
 */
export const TREND_LIST_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: ["trends"],
  properties: {
    trends: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["headline", "summary"],
        properties: {
          headline: { type: "string", description: "One-line topic headline." },
          summary: {
            type: "string",
            description: "Why it is notable right now, with brief context.",
          },
        },
      },
    },
  },
};

/**
 * モデル出力（トレンド候補リスト）を検証する zod スキーマ。
 */
export const AiTrendListSchema = z.object({
  trends: z.array(z.object({ headline: z.string(), summary: z.string() })),
});

/** {@link AiTrendListSchema} が受理するペイロード型。 */
export type AiTrendListPayload = z.infer<typeof AiTrendListSchema>;
