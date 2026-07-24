import type { CausalLink, Mapper, Source } from "@clarisse/domain";
import type { InferInsertModel } from "drizzle-orm";
import type { causalLinks } from "../schema/index.ts";

/** `causal_links` の挿入行（スキーマから派生）。 */
export type NewCausalLinkRow = InferInsertModel<typeof causalLinks>;

/**
 * ドメイン {@link CausalLink} → 編集元(MariaDB) の挿入行（T = `causal_links` 挿入行）。
 */
export class CausalLinkRowMapper implements Mapper<CausalLink, NewCausalLinkRow> {
  /**
   * ドメイン {@link CausalLink} を `causal_links` の挿入行へ写す。
   * @param link - 変換元の {@link CausalLink}。
   * @returns `causal_links` の挿入行。
   */
  map(link: CausalLink): NewCausalLinkRow {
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
