// HTTP ルート入力（admin の Issue エディタ）の境界検証。エディタのフォームは平坦なフィールドで
// POST されるので、zod で形・必須・enum を検証しつつ application の入力コマンド形へ変換する。
// ルート(interface)がここで parse し、検証済みコマンドをユースケースへ渡す（ユースケースは parse しない）。
// ドメイン固有の不変条件（slug 許可形・数値範囲・因果マップの構造）はここでは検証せず、VO の `of()` と
// `Issue.isValid()` / `CausalMap.validate()`（ユースケース）に委ねる。
import { EpistemicLabel, ImageProvenance, NodePosition, PublishStatus } from "@clarisse/domain";
import { z } from "zod";
import type { IssueFilterCommand } from "../../../application/usecases/issue/issueFilterCommand.ts";
import type { IssueMetaCommand } from "../../../application/usecases/issue/issueMetaCommand.ts";
import type {
  CausalEdgeCommand,
  CausalNodeCommand,
  SourceCommand,
} from "../../../application/usecases/issue/newIssueCommand.ts";

/** 空文字を `null` として扱う（未入力の日時・親 ID をそのまま通さないため）。 */
const emptyToNull = (value: string): string | null => (value.trim() === "" ? null : value);

/** 出典スロットの走査上限（AI 生成の多数の出典 ＋ 予備 1 行を取りこぼさない十分な数）。 */
const MAX_SOURCE_SLOTS = 30;

/**
 * フォーム値を文字列として読む（`parseBody` は `string | File` を返すため）。
 * @param body - `parseBody()` の戻り。
 * @param key - フィールド名。
 * @returns 文字列値。無ければ空文字。
 */
function formValue(body: Record<string, string | File>, key: string): string {
  const value = body[key];
  return typeof value === "string" ? value : "";
}

/**
 * ノードフォームの出典スロット（`source{i}Outlet` などの平坦フィールド）を出典コマンドへ畳む。
 *
 * クライアント JS を出さないため、出典は固定名のスロットで受ける。URL のある行だけを採用し、
 * 残り（媒体・見出し・要点）の妥当性は VO `Source.of()`（ユースケース側）に委ねる。
 * @param body - `parseBody()` の戻り（`source0Outlet`/`source0Url`/… を含む）。
 * @returns 入力された出典コマンド（{@link SourceCommand}）の配列。URL が空の行は捨てる。
 */
export function parseSourceCommands(body: Record<string, string | File>): SourceCommand[] {
  const sources: SourceCommand[] = [];
  for (let i = 0; i < MAX_SOURCE_SLOTS; i += 1) {
    const url = formValue(body, `source${i}Url`).trim();
    if (url === "") continue;
    sources.push({
      outlet: formValue(body, `source${i}Outlet`).trim(),
      title: formValue(body, `source${i}Title`).trim(),
      url,
      note: {
        en: formValue(body, `source${i}NoteEn`).trim(),
        ja: formValue(body, `source${i}NoteJa`).trim(),
      },
    });
  }
  return sources;
}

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
 * 既存事象のリンク（検索結果からの「原因/未来としてリンク」）の HTTP 入力スキーマ。
 *
 * `direction` は焦点から見た向きなので原因（{@link NodePosition.Cause}）か
 * 未来（{@link NodePosition.Future}）のみ受け付ける（焦点自体は張り替えない）。
 */
export const LinkExistingEventInputSchema = z.object({
  eventId: z.string().min(1),
  direction: z.union([z.literal(NodePosition.Cause), z.literal(NodePosition.Future)]),
});

/** AI で広げるときに一度に生成する最上位ノード数の上限（多すぎる生成＝タイムアウトを防ぐ）。 */
const EXPAND_MAX_COUNT = 6;

/**
 * 焦点事象を起点に AI で原因/未来を広げる HTTP 入力スキーマ。
 *
 * `direction` は原因（{@link NodePosition.Cause}）か未来（{@link NodePosition.Future}）のみ。
 * `count` は 1–{@link EXPAND_MAX_COUNT} に収め、未指定は 3。
 */
export const ExpandEventInputSchema = z.object({
  direction: z.union([z.literal(NodePosition.Cause), z.literal(NodePosition.Future)]),
  count: z.coerce.number().int().min(1).max(EXPAND_MAX_COUNT).default(3),
});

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

/**
 * ヒーロー画像の出所を設定する HTTP 入力スキーマ。
 *
 * 空文字は「記録しない」＝`null` に畳む（出所は必須ではないので、外す操作も表現できる必要がある）。
 */
export const HeroImageProvenanceInputSchema = z
  .object({
    provenance: z.union([z.nativeEnum(ImageProvenance), z.literal("")]).default(""),
  })
  .transform((v): { provenance: ImageProvenance | null } => ({
    provenance: v.provenance === "" ? null : v.provenance,
  }));
