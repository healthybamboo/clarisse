import { CausalEdge, type Mapper, Weight } from "@clarisse/domain";
import type { PCausalEdgeRow } from "../schema/d1";

/**
 * D1 行 → ドメイン {@link CausalEdge}（T = CausalEdge）。
 *
 * `weight` は {@link Weight} VO に包む。永続化専用の `causal_map_id` はドメインには持たせない。
 */
export class CausalEdgeMapper implements Mapper<PCausalEdgeRow, CausalEdge> {
  /**
   * `p_causal_edge` 行をドメイン {@link CausalEdge} へ写す。
   * @param row - `p_causal_edge` の行。
   * @returns 復元した {@link CausalEdge}。
   */
  map(row: PCausalEdgeRow): CausalEdge {
    return new CausalEdge({
      id: row.id,
      fromNodeId: row.fromNodeId,
      toNodeId: row.toNodeId,
      weight: new Weight(row.weight),
    });
  }
}

/** 共有インスタンス。 */
export const causalEdgeMapper = new CausalEdgeMapper();
