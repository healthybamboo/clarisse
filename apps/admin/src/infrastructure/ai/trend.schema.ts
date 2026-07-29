// トレンド候補リストの structured outputs スキーマ（プロバイダ非依存の JSON Schema）と、
// 応答をさらに検証する zod スキーマ。生成本体の issueDraft.schema と同じ思想で、モデル出力は
// JSON Schema で型付け → zod で再検証する。
//
// カテゴリは**登録済みカテゴリの表示名に enum で固定**する（モデルに勝手なカテゴリ名を作らせない）。
// 選択肢は実行時にしか分からないのでスキーマはビルダー関数にしてある。
import { z } from "zod";

/**
 * トレンド候補リストの JSON Schema を組み立てる（structured outputs 用・純粋関数）。
 *
 * `category` は選択肢がある場合だけ `enum` で候補名に固定する（選択肢が無いときは自由文字列。
 * 消費側が照合に失敗して未選択に落ちる）。
 * @param categoryNames - 選ばせるカテゴリの表示名。空配列なら enum を付けない。
 * @returns structured outputs に渡す JSON Schema。
 */
export function buildTrendListJsonSchema(
  categoryNames: readonly string[],
): Record<string, unknown> {
  return {
    type: "object",
    additionalProperties: false,
    required: ["trends"],
    properties: {
      trends: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["headline", "summary", "occurredOn", "category"],
          properties: {
            headline: { type: "string", description: "One-line topic headline." },
            summary: {
              type: "string",
              description: "Why it is notable right now, with brief context.",
            },
            occurredOn: {
              type: "string",
              description:
                "The date the event happened or last developed, as YYYY-MM-DD. Use the date reported by the sources you found, not today's date by default.",
            },
            category: {
              type: "string",
              description:
                "The single best-fitting category for this topic, copied verbatim from the allowed list.",
              ...(categoryNames.length > 0 ? { enum: [...categoryNames] } : {}),
            },
          },
        },
      },
    },
  };
}

/**
 * モデル出力（トレンド候補リスト）を検証する zod スキーマ。
 *
 * `category` は古いプロンプト/モデルが落とすことがあるので任意にし、無ければ `null` に正規化する。
 */
export const AiTrendListSchema = z.object({
  trends: z.array(
    z.object({
      headline: z.string(),
      summary: z.string(),
      // 日付はモデルが落とすことがある。任意にし、無ければ null（＝新しさ不明）に正規化する。
      occurredOn: z
        .string()
        .nullish()
        .transform((v) => v ?? null),
      category: z
        .string()
        .nullish()
        .transform((value) => (value === undefined || value === null ? null : value)),
    }),
  ),
});

/** {@link AiTrendListSchema} が受理するペイロード型。 */
export type AiTrendListPayload = z.infer<typeof AiTrendListSchema>;
