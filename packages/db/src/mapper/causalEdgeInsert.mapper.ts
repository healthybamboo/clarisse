import type { CausalEdge, DualMapper } from "@clarisse/domain";
import type { PCausalEdgeInsert } from "../schema/d1";

/**
 * ドメイン {@link CausalEdge} ＋ 親マップ ID → D1 挿入行（T = `p_causal_edge` 挿入行）。
 *
 * エッジは所有元の `causal_map_id` を持たないため、挿入時に第 2 ソースで与える（{@link DualMapper}）。
 */
export class CausalEdgeInsertMapper implements DualMapper<CausalEdge, string, PCausalEdgeInsert> {
  /**
   * ドメイン {@link CausalEdge} を `p_causal_edge` 挿入行へ写す。
   * @param edge - 変換元の {@link CausalEdge}。
   * @param causalMapId - 属する `p_causal_map` の ID。
   * @returns `p_causal_edge` の挿入行。
   */
  map(edge: CausalEdge, causalMapId: string): PCausalEdgeInsert {
    return {
      id: edge.id,
      causalMapId,
      fromNodeId: edge.fromNodeId,
      toNodeId: edge.toNodeId,
      weight: edge.weight.value,
    };
  }
}

/** 共有インスタンス。 */
export const causalEdgeInsertMapper = new CausalEdgeInsertMapper();
