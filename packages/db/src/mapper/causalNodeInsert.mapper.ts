import type { CausalNode, DualMapper, Source } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { PCausalNodeInsert } from "../schema/d1";

/**
 * ドメイン {@link CausalNode} ＋ 親マップ ID → D1 挿入行（T = `p_causal_node` 挿入行）。
 *
 * ノードは自分が属する `causal_map_id` を持たない（所有は親側）。挿入時に親の ID を第 2 ソースで
 * 与えて FK 列を埋める（{@link DualMapper}）。
 */
export class CausalNodeInsertMapper implements DualMapper<CausalNode, string, PCausalNodeInsert> {
  /**
   * ドメイン {@link CausalNode} を `p_causal_node` 挿入行へ写す。
   * @param node - 変換元の {@link CausalNode}。
   * @param causalMapId - 属する `p_causal_map` の ID。
   * @returns `p_causal_node` の挿入行。
   */
  map(node: CausalNode, causalMapId: string): PCausalNodeInsert {
    return {
      id: node.id,
      causalMapId,
      position: node.position,
      title: packI18n(node.title),
      description: packI18n(node.description),
      confidence: node.confidence.value,
      epistemicLabel: node.label,
      parentId: node.parentId,
      sortOrder: node.order,
      sources: this.packSources(node.sources),
    };
  }

  /**
   * 出典（{@link Source}）配列を `sources` 列の JSON へ畳む。
   * @param sources - 出典の配列。
   * @returns JSON 文字列。空配列なら `null`（列を持たせない）。
   */
  private packSources(sources: readonly Source[]): string | null {
    return sources.length > 0 ? JSON.stringify(sources) : null;
  }
}
