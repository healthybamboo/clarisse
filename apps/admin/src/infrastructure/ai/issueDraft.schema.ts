// 外部（Claude API）から来る生成結果の境界検証。モデル出力は型が保証できないので zod で parse し、
// そこから先は型を信頼する。あわせて、同じ形を Claude の structured outputs に渡す JSON Schema として
// 明示する（モデル側にも形を強制し、壊れた JSON を受け取らないようにする）。
// i18n は平坦なフィールド（titleEn/titleJa）で受ける — 入れ子を減らすほどモデルの出力が安定する。
// 出典つき（ディープリサーチ）版は sources を各ノードに載せる。web 検索を使う実装（Claude）だけが
// この形を要求し、使わない実装は出典なしの基本形を使う。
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

/** 出典 1 件の JSON Schema。実際に web 検索で取得した記事のみを引く。 */
const SourceSchema = {
  type: "object",
  additionalProperties: false,
  required: ["outlet", "title", "url", "noteEn", "noteJa"],
  properties: {
    outlet: { type: "string", description: "Publication name, e.g. Reuters or Nikkei." },
    title: { type: "string", description: "Article headline, copied verbatim." },
    url: {
      type: "string",
      description: "Article URL. Must be a URL you actually retrieved via web search.",
    },
    noteEn: {
      type: "string",
      description: "One sentence: what this article states that backs this node (English).",
    },
    noteJa: { type: "string", description: "The same note in natural Japanese." },
  },
} as const;

/** 出典配列プロパティ（`sources`）。無ければ空配列。 */
const SourcesProperty = {
  type: "array",
  description:
    "Real sources for this node, each an article you retrieved via web search. Use [] if you found none.",
  items: SourceSchema,
} as const;

/**
 * 因果ノードの JSON Schema を組み立てる（出典の有無・子の有無を切り替える）。
 * @param opts - 生成オプション。
 * @param opts.withSources - `sources` を必須プロパティに含めるか。
 * @param opts.withChildren - `children`（1 段の入れ子）を含めるか。
 * @returns ノード 1 件の JSON Schema。
 */
function nodeSchema(opts: {
  withSources: boolean;
  withChildren: boolean;
}): Record<string, unknown> {
  const properties: Record<string, unknown> = { ...NodeProperties };
  const required: string[] = [...NODE_KEYS];
  if (opts.withSources) {
    properties.sources = SourcesProperty;
    required.push("sources");
  }
  if (opts.withChildren) {
    properties.children = {
      type: "array",
      description:
        "Zero to two nodes that sit one level below this one. Use [] when there are none.",
      items: nodeSchema({ withSources: opts.withSources, withChildren: false }),
    };
    required.push("children");
  }
  return { type: "object", additionalProperties: false, required, properties };
}

/**
 * イシュー下書きの JSON Schema を組み立てる。
 * @param withSources - 各ノード・焦点に出典（`sources`/`focalSources`）を要求するか。
 * @returns Claude の structured outputs（`output_config.format`）に渡す JSON Schema。
 */
function buildIssueDraftSchema(withSources: boolean): Record<string, unknown> {
  const node = nodeSchema({ withSources, withChildren: true });
  const required = [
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
  ];
  const properties: Record<string, unknown> = {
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
      items: node,
    },
    futures: {
      type: "array",
      description: "Top-level outlooks: what follows from this. Ordered from most to least likely.",
      items: node,
    },
  };
  if (withSources) {
    properties.focalSources = SourcesProperty;
    required.push("focalSources");
  }
  return { type: "object", additionalProperties: false, required, properties };
}

/**
 * 出典なしの下書き JSON Schema（web 検索を使わない実装向け）。
 *
 * 再帰スキーマは structured outputs で使えないため、入れ子は 1 段（`children`）に固定する。
 * 数値の範囲制約は載せない（サポート外なので、範囲は取り込み側で丸める）。
 */
export const ISSUE_DRAFT_JSON_SCHEMA: Record<string, unknown> = buildIssueDraftSchema(false);

/**
 * 出典つきの下書き JSON Schema（ディープリサーチ実装向け）。各ノードと焦点に `sources` を要求する。
 */
export const SOURCED_ISSUE_DRAFT_JSON_SCHEMA: Record<string, unknown> = buildIssueDraftSchema(true);

const AiSourceSchema = z.object({
  outlet: z.string(),
  title: z.string(),
  url: z.string(),
  noteEn: z.string(),
  noteJa: z.string(),
});

const AiNodeSchema = z.object({
  titleEn: z.string(),
  titleJa: z.string(),
  descriptionEn: z.string(),
  descriptionJa: z.string(),
  confidence: z.number(),
  label: z.nativeEnum(EpistemicLabel),
  weight: z.number(),
  sources: z.array(AiSourceSchema).default([]),
});

/**
 * Claude が返す下書き JSON の検証スキーマ。`parse` に通した値だけを取り込み側で信頼する。
 * 出典（`sources`/`focalSources`）は省略可能（出典なしの実装は空配列になる）。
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
  focalSources: z.array(AiSourceSchema).default([]),
  causes: z.array(AiNodeSchema.extend({ children: z.array(AiNodeSchema).default([]) })),
  futures: z.array(AiNodeSchema.extend({ children: z.array(AiNodeSchema).default([]) })),
});

/**
 * 検証済みの下書きペイロード（{@link AiIssueDraftSchema} から導出）。
 */
export type AiIssueDraftPayload = z.infer<typeof AiIssueDraftSchema>;
