import {
  CausalNode,
  Confidence,
  type EpistemicLabel,
  type Mapper,
  type NodePosition,
} from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import type { PCausalNodeRow } from "../schema/d1";

/**
 * D1 行 → ドメイン {@link CausalNode}（T = CausalNode）。
 *
 * `position`/`epistemic_label` は publish で書かれた信頼できる値として {@link NodePosition}/
 * {@link EpistemicLabel} に復元する。`confidence` は {@link Confidence} VO に包む。永続化専用の
 * `causal_map_id` はドメインには持たせない（親 FK は挿入時にのみ使う）。
 */
export class CausalNodeMapper implements Mapper<PCausalNodeRow, CausalNode> {
  /**
   * `p_causal_node` 行をドメイン {@link CausalNode} へ写す。
   * @param row - `p_causal_node` の行。
   * @returns 復元した {@link CausalNode}。
   */
  map(row: PCausalNodeRow): CausalNode {
    return new CausalNode({
      id: row.id,
      position: row.position as NodePosition,
      title: parseI18n(row.title) ?? { en: "", ja: "" },
      description: parseI18n(row.description) ?? { en: "", ja: "" },
      confidence: new Confidence(row.confidence),
      label: row.epistemicLabel as EpistemicLabel,
      parentId: row.parentId,
      order: row.sortOrder,
    });
  }
}

/** 共有インスタンス。 */
export const causalNodeMapper = new CausalNodeMapper();
