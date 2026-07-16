// 配信 D1 の型付き read（Workers 安全）。因果マップ（マップ本体・ノード・エッジ）の取得。
import { asc, eq } from "drizzle-orm";
import {
  type PCausalEdgeRow,
  type PCausalMapRow,
  type PCausalNodeRow,
  pCausalEdge,
  pCausalMap,
  pCausalNode,
} from "../schema/d1";
import type { ReaderDb } from "./readerDb";

/**
 * トピック ID から因果マップ本体（焦点ノード ID を持つ）を読む。
 * @param db - {@link ReaderDb}。
 * @param topicId - 対象トピックの ID。
 * @returns 該当する `p_causal_map` 行。無ければ `null`。
 */
export async function readCausalMapByTopic(
  db: ReaderDb,
  topicId: string,
): Promise<PCausalMapRow | null> {
  const rows = await db.select().from(pCausalMap).where(eq(pCausalMap.topicId, topicId)).limit(1);
  return rows[0] ?? null;
}

/**
 * 因果マップのノードを表示順（`sort_order` 昇順）で読む。
 * @param db - {@link ReaderDb}。
 * @param causalMapId - 対象マップの ID。
 * @returns `p_causal_node` 行の配列（兄弟間は `sort_order` 昇順）。
 */
export async function readCausalNodes(
  db: ReaderDb,
  causalMapId: string,
): Promise<PCausalNodeRow[]> {
  return db
    .select()
    .from(pCausalNode)
    .where(eq(pCausalNode.causalMapId, causalMapId))
    .orderBy(asc(pCausalNode.sortOrder));
}

/**
 * 因果マップのエッジを読む（線の太さ = `weight` の描画に使う）。
 * @param db - {@link ReaderDb}。
 * @param causalMapId - 対象マップの ID。
 * @returns `p_causal_edge` 行の配列。
 */
export async function readCausalEdges(
  db: ReaderDb,
  causalMapId: string,
): Promise<PCausalEdgeRow[]> {
  return db.select().from(pCausalEdge).where(eq(pCausalEdge.causalMapId, causalMapId));
}
