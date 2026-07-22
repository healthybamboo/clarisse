// HTTP ルート入力（admin の Issue エディタ）の境界検証。エディタのフォームは平坦なフィールドで
// POST されるので、zod で形・必須・enum を検証しつつ application の入力コマンド形へ変換する。
// ルート(interface)がここで parse し、検証済みコマンドをユースケースへ渡す（ユースケースは parse しない）。
// ドメイン固有の不変条件（slug 許可形・数値範囲・因果マップの構造）はここでは検証せず、VO の `of()` と
// `Issue.isValid()` / `CausalMap.validate()`（ユースケース）に委ねる。
import { EpistemicLabel, NodePosition, PublishStatus } from "@clarisse/domain";
import { z } from "zod";
import type { IssueFilterCommand } from "../../../application/usecases/issue/issueFilterCommand.ts";
import type { IssueMetaCommand } from "../../../application/usecases/issue/issueMetaCommand.ts";
import type {
  CausalEdgeCommand,
  CausalNodeCommand,
} from "../../../application/usecases/issue/newIssueCommand.ts";

/** 空文字を `null` として扱う（未入力の日時・親 ID をそのまま通さないため）。 */
const emptyToNull = (value: string): string | null => (value.trim() === "" ? null : value);

/**
 * Issue メタ（作成・メタタブ更新の両方）の HTTP 入力スキーマ。
 *
 * `parse` すると {@link IssueMetaCommand} に適合した値を返す。
 */
export const IssueMetaInputSchema = z
  .object({
    id: z.string().min(1),
    slug: z.string(),
    categoryId: z.string().min(1),
    titleEn: z.string(),
    titleJa: z.string(),
    leadEn: z.string(),
    leadJa: z.string(),
    status: z.nativeEnum(PublishStatus),
    publishedAt: z.string().default(""),
  })
  .transform(
    (v): IssueMetaCommand => ({
      id: v.id,
      slug: v.slug,
      categoryId: v.categoryId,
      title: { en: v.titleEn, ja: v.titleJa },
      lead: { en: v.leadEn, ja: v.leadJa },
      status: v.status,
      publishedAt: emptyToNull(v.publishedAt),
    }),
  );

/**
 * 因果ノード 1 件（インスペクタ／追加フォーム）の HTTP 入力スキーマ。
 *
 * `parse` すると {@link CausalNodeCommand} に適合した値を返す。`order` はフォームに出さず、
 * 追加時はユースケースが末尾を採番するため 0 で通す。
 */
export const CausalNodeInputSchema = z
  .object({
    id: z.string().min(1),
    position: z.nativeEnum(NodePosition),
    titleEn: z.string(),
    titleJa: z.string(),
    descriptionEn: z.string().default(""),
    descriptionJa: z.string().default(""),
    confidence: z.coerce.number(),
    label: z.nativeEnum(EpistemicLabel),
    parentId: z.string().default(""),
    order: z.coerce.number().int().default(0),
  })
  .transform(
    (v): CausalNodeCommand => ({
      id: v.id,
      position: v.position,
      title: { en: v.titleEn, ja: v.titleJa },
      description: { en: v.descriptionEn, ja: v.descriptionJa },
      confidence: v.confidence,
      label: v.label,
      parentId: emptyToNull(v.parentId),
      order: v.order,
    }),
  );

/**
 * 因果エッジ 1 件（エッジ追加フォーム）の HTTP 入力スキーマ。
 *
 * `parse` すると {@link CausalEdgeCommand} に適合した値を返す。
 */
export const CausalEdgeInputSchema = z.object({
  id: z.string().min(1),
  fromNodeId: z.string().min(1),
  toNodeId: z.string().min(1),
  weight: z.coerce.number(),
}) satisfies z.ZodType<CausalEdgeCommand>;

/**
 * 一覧の絞り込み条件（クエリ文字列）の HTTP 入力スキーマ。
 *
 * すべて任意で、未指定・空文字は `null`（＝すべて）に畳む。`parse` すると
 * {@link IssueFilterCommand} に適合した値を返す。
 */
export const IssueFilterInputSchema = z
  .object({
    q: z.string().default(""),
    categoryId: z.string().default(""),
    status: z.union([z.nativeEnum(PublishStatus), z.literal("")]).default(""),
  })
  .transform(
    (v): IssueFilterCommand => ({
      keyword: emptyToNull(v.q),
      categoryId: emptyToNull(v.categoryId),
      status: v.status === "" ? null : v.status,
    }),
  );
