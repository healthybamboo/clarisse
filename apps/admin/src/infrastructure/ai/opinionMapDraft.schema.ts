// 外部（Claude API）から来る意見マップ生成結果の境界検証。モデル出力は型が保証できないので zod で
// parse し、そこから先は型を信頼する。あわせて、同じ形を Claude の structured outputs に渡す
// JSON Schema として明示する（モデル側にも形を強制し、壊れた JSON を受け取らないようにする）。
// i18n は平坦なフィールド（questionEn/questionJa 等）で受ける — 入れ子を減らすほどモデルの出力が安定する。
import { z } from "zod";

const STANCE_KEYS = ["outletName", "positionValue", "oneLineEn", "oneLineJa", "sourceUrl"] as const;

const StanceSchema = {
  type: "object",
  additionalProperties: false,
  required: STANCE_KEYS,
  properties: {
    outletName: {
      type: "string",
      description: "Outlet name, copied exactly from the allowed outlet list.",
    },
    positionValue: {
      type: "number",
      description:
        "Position on the opinion axis, -1.0 (should-correct / demands intervention) to +1.0 (accept / tolerant), 0 = neutral.",
    },
    oneLineEn: {
      type: "string",
      description: "One-line summary of the outlet's stance in English.",
    },
    oneLineJa: {
      type: "string",
      description: "One-line summary in Japanese (a natural rewrite, not a literal translation).",
    },
    sourceUrl: {
      type: "string",
      description:
        "URL of a real article backing the stance, copied exactly from the allowed sources.",
    },
  },
} as const;

/**
 * Claude の structured outputs（`output_config.format`）に渡す JSON Schema。
 *
 * 数値の範囲制約（`positionValue` の -1〜+1）は載せない（structured outputs はサポート外なので、
 * 範囲は取り込み側の Mapper で丸める）。全フィールド必須・`additionalProperties:false` で形を固定する。
 */
export const OPINION_MAP_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: [
    "questionEn",
    "questionJa",
    "leftPoleEn",
    "leftPoleJa",
    "rightPoleEn",
    "rightPoleJa",
    "stances",
  ],
  properties: {
    questionEn: { type: "string", description: "The opinion question in English." },
    questionJa: { type: "string", description: "The opinion question in Japanese." },
    leftPoleEn: {
      type: "string",
      description: "Label for the left pole (the should-correct / 是正 side) in English.",
    },
    leftPoleJa: { type: "string", description: "Label for the left pole (是正 side) in Japanese." },
    rightPoleEn: {
      type: "string",
      description: "Label for the right pole (the accept / 容認 side) in English.",
    },
    rightPoleJa: {
      type: "string",
      description: "Label for the right pole (容認 side) in Japanese.",
    },
    stances: {
      type: "array",
      description: "One stance per outlet that has findable coverage of the question.",
      items: StanceSchema,
    },
  },
} as const;

const AiStanceSchema = z.object({
  outletName: z.string(),
  positionValue: z.number(),
  oneLineEn: z.string(),
  oneLineJa: z.string(),
  sourceUrl: z.string(),
});

/**
 * Claude が返す意見マップ JSON の検証スキーマ。`parse` に通した値だけを取り込み側で信頼する。
 */
export const AiOpinionMapSchema = z.object({
  questionEn: z.string(),
  questionJa: z.string(),
  leftPoleEn: z.string(),
  leftPoleJa: z.string(),
  rightPoleEn: z.string(),
  rightPoleJa: z.string(),
  stances: z.array(AiStanceSchema),
});

/**
 * 検証済みの意見マップペイロード（{@link AiOpinionMapSchema} から導出）。
 */
export type AiOpinionMapPayload = z.infer<typeof AiOpinionMapSchema>;
