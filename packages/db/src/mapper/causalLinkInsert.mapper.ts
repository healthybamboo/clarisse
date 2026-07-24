import type { CausalLink, Mapper, Source } from "@clarisse/domain";
import type { PCausalLinkInsert } from "../schema/d1";

/**
 * ドメイン {@link CausalLink} → D1 挿入行（T = `p_causal_link` 挿入行）。
 *
 * リンクは端点の事象 ID を自分で持つので親 FK は不要（単一ソースの {@link Mapper}）。
 */
export class CausalLinkInsertMapper implements Mapper<CausalLink, PCausalLinkInsert> {
  /**
   * ドメイン {@link CausalLink} を `p_causal_link` 挿入行へ写す。
   * @param link - 変換元の {@link CausalLink}。
   * @returns `p_causal_link` の挿入行。
   */
  map(link: CausalLink): PCausalLinkInsert {
    return {
      id: link.id,
      fromEventId: link.fromEventId,
      toEventId: link.toEventId,
      weight: link.weight.value,
      sortOrder: link.order,
      sources: this.packSources(link.sources),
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
