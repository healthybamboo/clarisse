// 配信 D1 の型付き read（Workers 安全）。事象グラフ（焦点ごとに展開済みの枝と、その事象）の取得。
import { asc, eq, inArray } from "drizzle-orm";
import { type PEventRow, pEvent, type VEventBranchRow, vEventBranch } from "../schema/d1";
import type { ReaderDb } from "./readerDb";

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
