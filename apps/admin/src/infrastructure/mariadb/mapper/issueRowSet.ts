// Issue 集約 ↔ 編集元(MariaDB) 行の変換で使う行セット DTO と行型。集約は複数テーブルに跨るため、
// 入出力をこの中間型にまとめて Mapper<S,T> の単一ソース契約に載せる（[mappers] 規約）。
import type { causalEdges, causalMaps, causalNodes, issues } from "../schema/index.ts";

/** `issues` の SELECT 行型。 */
export type IssueRow = typeof issues.$inferSelect;
/** `issues` の INSERT 行型。 */
export type NewIssue = typeof issues.$inferInsert;
/** `causal_maps` の INSERT 行型。 */
export type NewCausalMap = typeof causalMaps.$inferInsert;
/** `causal_nodes` の SELECT 行型。 */
export type CausalNodeRow = typeof causalNodes.$inferSelect;
/** `causal_nodes` の INSERT 行型。 */
export type NewCausalNode = typeof causalNodes.$inferInsert;
/** `causal_edges` の SELECT 行型。 */
export type CausalEdgeRow = typeof causalEdges.$inferSelect;
/** `causal_edges` の INSERT 行型。 */
export type NewCausalEdge = typeof causalEdges.$inferInsert;

/**
 * 1 つの Issue 集約を構成する編集元の行（読み取り用）。
 * @property issue - トピック行。
 * @property nodes - 因果ノード行の配列。
 * @property edges - 因果エッジ行の配列。
 */
export interface IssueRowSet {
  issue: IssueRow;
  nodes: CausalNodeRow[];
  edges: CausalEdgeRow[];
}

/**
 * 1 つの Issue 集約を永続化するための挿入行一式（書き込み用）。
 * @property issue - トピック挿入行。
 * @property causalMap - 因果マップ挿入行。
 * @property nodes - 因果ノード挿入行の配列。
 * @property edges - 因果エッジ挿入行の配列。
 */
export interface IssueRowSetInsert {
  issue: NewIssue;
  causalMap: NewCausalMap;
  nodes: NewCausalNode[];
  edges: NewCausalEdge[];
}
