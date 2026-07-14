// ユースケースの境界で受ける生入力を zod で検証する（形・必須・型・enum）。ドメイン固有の不変条件
// （slug の許可形・因果マップの構造）は refine に埋め込まず、ドメインの VO/検証に委ねる。
import { EpistemicLabel, NodePosition, PublishStatus } from "@clarisse/domain";
import { z } from "zod";

const I18nInput = z.object({ en: z.string(), ja: z.string() });

const CausalNodeInput = z.object({
  id: z.string().min(1),
  position: z.nativeEnum(NodePosition),
  title: I18nInput,
  description: I18nInput,
  confidence: z.number(),
  label: z.nativeEnum(EpistemicLabel),
  parentId: z.string().min(1).nullable(),
  order: z.number().int(),
});

const CausalEdgeInput = z.object({
  id: z.string().min(1),
  fromNodeId: z.string().min(1),
  toNodeId: z.string().min(1),
  weight: z.number(),
});

/**
 * Issue の作成/更新でユースケースが受け取る入力スキーマ。
 *
 * 因果マップを内包する。enum は {@link PublishStatus}/{@link NodePosition}/{@link EpistemicLabel} で
 * 検証する。数値（confidence/weight）や slug の許可形はドメインの VO（`Confidence`/`Weight`/`Slug`）が
 * 境界の `of()` で弾く。構造（焦点1つ・DAG 等）は `Issue.isValid()`/`CausalMap.validate()` が担う。
 */
export const NewIssueInput = z.object({
  id: z.string().min(1),
  slug: z.string(),
  categoryId: z.string().min(1),
  title: I18nInput,
  lead: I18nInput,
  status: z.nativeEnum(PublishStatus),
  publishedAt: z.string().nullable(),
  causalMap: z.object({
    nodes: z.array(CausalNodeInput),
    edges: z.array(CausalEdgeInput),
  }),
});

/** {@link NewIssueInput} から導出した入力型。 */
export type NewIssueInput = z.infer<typeof NewIssueInput>;
