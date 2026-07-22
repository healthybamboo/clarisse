// 外部（Claude API）から来る生成結果の境界検証。モデル出力は型が保証できないので zod で parse し、
// そこから先は型を信頼する。あわせて、同じ形を Claude の structured outputs に渡す JSON Schema として
// 明示する（モデル側にも形を強制し、壊れた JSON を受け取らないようにする）。
// i18n は平坦なフィールド（titleEn/titleJa）で受ける — 入れ子を減らすほどモデルの出力が安定する。
import { EpistemicLabel } from "@clarisse/domain";
import { z } from "zod";

const LABELS = Object.values(EpistemicLabel);

const NodeProperties = {
  titleEn: { type: "string", description: "Node headline in English." },
  titleJa: { type: "string", description: "Node headline in Japanese." },
  descriptionEn: { type: "string", description: "One or two sentences in English." },
  descriptionJa: { type: "string", description: "One or two sentences in Japanese." },
  confidence: {
    type: "integer",
    description:
      "How likely this factor is true, 0-100. Be honest: use low values for speculation.",
  },
  label: {
    type: "string",
    enum: LABELS,
    description:
      "FACT for established facts, BACKGROUND for context, PREDICTION for what may come, DISPUTED when sources disagree.",
  },
  weight: {
    type: "number",
    description: "Strength of the link to the parent node, 0.0-1.0.",
  },
} as const;

const NODE_KEYS = [
  "titleEn",
  "titleJa",
  "descriptionEn",
  "descriptionJa",
  "confidence",
  "label",
  "weight",
] as const;

const ChildNodeSchema = {
  type: "object",
  additionalProperties: false,
  required: NODE_KEYS,
  properties: NodeProperties,
} as const;

const NodeSchema = {
  type: "object",
  additionalProperties: false,
  required: [...NODE_KEYS, "children"],
  properties: {
    ...NodeProperties,
    children: {
      type: "array",
      description:
        "Zero to two nodes that sit one level below this one. Use [] when there are none.",
      items: ChildNodeSchema,
    },
  },
} as const;

/**
 * Claude の structured outputs（`output_config.format`）に渡す JSON Schema。
 *
 * 再帰スキーマは structured outputs で使えないため、入れ子は 1 段（`children`）に固定する。
 * 数値の範囲制約は載せない（サポート外なので、範囲は取り込み側で丸める）。
 */
export const ISSUE_DRAFT_JSON_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: [
    "slug",
    "titleEn",
    "titleJa",
    "leadEn",
    "leadJa",
    "focalDescriptionEn",
    "focalDescriptionJa",
    "focalConfidence",
    "focalLabel",
    "causes",
    "futures",
  ],
  properties: {
    slug: {
      type: "string",
      description: "URL slug: lowercase ASCII words joined by single hyphens, e.g. yen-breaks-160.",
    },
    titleEn: { type: "string", description: "Issue headline in English." },
    titleJa: { type: "string", description: "Issue headline in Japanese." },
    leadEn: { type: "string", description: "Two or three sentence lead paragraph in English." },
    leadJa: { type: "string", description: "Two or three sentence lead paragraph in Japanese." },
    focalDescriptionEn: { type: "string", description: "What the focal node states, in English." },
    focalDescriptionJa: { type: "string", description: "What the focal node states, in Japanese." },
    focalConfidence: { type: "integer", description: "Confidence in the focal claim, 0-100." },
    focalLabel: { type: "string", enum: LABELS },
    causes: {
      type: "array",
      description: "Top-level causes: why this happened. Ordered from most to least important.",
      items: NodeSchema,
    },
    futures: {
      type: "array",
      description: "Top-level outlooks: what follows from this. Ordered from most to least likely.",
      items: NodeSchema,
    },
  },
} as const;

const AiNodeSchema = z.object({
  titleEn: z.string(),
  titleJa: z.string(),
  descriptionEn: z.string(),
  descriptionJa: z.string(),
  confidence: z.number(),
  label: z.nativeEnum(EpistemicLabel),
  weight: z.number(),
});

/**
 * Claude が返す下書き JSON の検証スキーマ。`parse` に通した値だけを取り込み側で信頼する。
 */
export const AiIssueDraftSchema = z.object({
  slug: z.string(),
  titleEn: z.string(),
  titleJa: z.string(),
  leadEn: z.string(),
  leadJa: z.string(),
  focalDescriptionEn: z.string(),
  focalDescriptionJa: z.string(),
  focalConfidence: z.number(),
  focalLabel: z.nativeEnum(EpistemicLabel),
  causes: z.array(AiNodeSchema.extend({ children: z.array(AiNodeSchema).default([]) })),
  futures: z.array(AiNodeSchema.extend({ children: z.array(AiNodeSchema).default([]) })),
});

/**
 * 検証済みの下書きペイロード（{@link AiIssueDraftSchema} から導出）。
 */
export type AiIssueDraftPayload = z.infer<typeof AiIssueDraftSchema>;
