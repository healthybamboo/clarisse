// 配信 D1 の型付き read（Workers 安全）。事象グラフ（焦点ごとに展開済みの枝と、その事象）の取得。
import { asc, eq, inArray, or } from "drizzle-orm";
import {
  type PCausalLinkRow,
  type PEventRow,
  pCausalLink,
  pEvent,
  type VEventBranchRow,
  vEventBranch,
} from "../schema/d1";
import type { ReaderDb } from "./readerDb";

/**
 * slug を指定して事象を 1 件読む（事象中心ページ `/map/<slug>` の入口）。
 * @param db - {@link ReaderDb}。
 * @param slug - 事象の slug。
 * @returns 該当する `p_event` 行。無ければ `null`。
 */
export async function readEventBySlug(db: ReaderDb, slug: string): Promise<PEventRow | null> {
  const rows = await db.select().from(pEvent).where(eq(pEvent.slug, slug)).limit(1);
  return rows[0] ?? null;
}

/**
 * 指定した事象群に接続するリンク（原因側・未来側の両方向）を読む。
 *
 * 焦点近傍を 1 段ずつ広げる幅優先探索に使う。展開済みの枝（`v_event_branch`）は「イシューの焦点」しか
 * 持たないので、任意の事象を中心に据える `/map` ではリンクをたどって組み立てる（再帰 SQL は書かない）。
 * @param db - {@link ReaderDb}。
 * @param eventIds - 起点にする事象 ID。空配列なら問い合わせない。
 * @returns いずれかの端点が `eventIds` に含まれる `p_causal_link` 行。
 */
export async function readCausalLinksTouching(
  db: ReaderDb,
  eventIds: readonly string[],
): Promise<PCausalLinkRow[]> {
  if (eventIds.length === 0) return [];
  const ids = [...eventIds];
  return db
    .select()
    .from(pCausalLink)
    .where(or(inArray(pCausalLink.fromEventId, ids), inArray(pCausalLink.toEventId, ids)));
}

/**
 * 焦点に紐づく展開済みの枝を表示順で読む。
 *
 * publish 時に materialize してあるので再帰クエリは不要（設計: design/EVENT_GRAPH.md §3）。
 * @param db - {@link ReaderDb}。
 * @param focalEventId - 中心に据える事象の ID。
 * @returns `v_event_branch` 行の配列（深さ昇順 → 同じ親の中では `sort_order` 昇順）。
 */
export async function readEventBranches(
  db: ReaderDb,
  focalEventId: string,
): Promise<VEventBranchRow[]> {
  return db
    .select()
    .from(vEventBranch)
    .where(eq(vEventBranch.focalEventId, focalEventId))
    .orderBy(asc(vEventBranch.depth), asc(vEventBranch.sortOrder));
}

/**
 * ID を指定して事象を読む。
 * @param db - {@link ReaderDb}。
 * @param ids - 読む事象の ID。空配列なら問い合わせない。
 * @returns `p_event` 行の配列。
 */
export async function readEventsByIds(db: ReaderDb, ids: readonly string[]): Promise<PEventRow[]> {
  if (ids.length === 0) return [];
  return db
    .select()
    .from(pEvent)
    .where(inArray(pEvent.id, [...ids]));
}
