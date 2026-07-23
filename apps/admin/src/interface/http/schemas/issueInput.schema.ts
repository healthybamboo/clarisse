// HTTP ルート入力（admin の Issue 作成/更新）の境界検証。zod で形・必須・型・enum を検証し、
// application の入力コマンド {@link NewIssueCommand} に適合させる（`satisfies` でコンパイル時に担保）。
// ルート(interface)がここで parse し、検証済みコマンドをユースケースへ渡す（ユースケースは parse しない）。
import { EpistemicLabel, NodePosition, PublishStatus } from "@clarisse/domain";
import { z } from "zod";
import type { NewIssueCommand } from "../../../application/usecases/issue/newIssueCommand.ts";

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
 * Issue 作成/更新の HTTP 入力スキーマ。`parse` すると {@link NewIssueCommand} に適合した値を返す。
 *
 * ドメイン固有の不変条件（slug 許可形・数値範囲・因果マップの構造）はここでは検証せず、VO の `of()` と
 * `Issue.isValid()`/`CausalMap.validate()`（ユースケース）に委ねる。
 */
export const NewIssueInputSchema = z.object({
  id: z.string().min(1),
  slug: z.string(),
  categoryId: z.string().min(1),
  title: I18nInput,
  lead: I18nInput,
  status: z.nativeEnum(PublishStatus),
  publishedAt: z.string().nullable(),
  heroImageUrl: z.string().nullable(),
  causalMap: z.object({
    nodes: z.array(CausalNodeInput),
    edges: z.array(CausalEdgeInput),
  }),
}) satisfies z.ZodType<NewIssueCommand>;
