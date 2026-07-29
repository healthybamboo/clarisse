import { CausalLink, type Mapper, Source, Weight } from "@clarisse/domain";
import type { I18nText } from "@clarisse/i18n";
import type { PCausalLinkRow } from "../schema/d1";

/** `sources` JSON 列 1 要素の形（{@link Source} と対応）。 */
interface SourceJson {
  outlet: string;
  title: string;
  url: string;
  note: I18nText;
  /** 記事の代表画像（og:image）。取得できていない出典・旧データには無い。 */
  imageUrl?: string | null;
}

/**
 * D1 行 → ドメイン {@link CausalLink}（T = CausalLink）。
 *
 * 向きは行のまま（`from_event_id` が原因側）。`weight` は {@link Weight} VO に包む。
 */
export class CausalLinkMapper implements Mapper<PCausalLinkRow, CausalLink> {
  /**
   * `p_causal_link` 行をドメイン {@link CausalLink} へ写す。
   * @param row - `p_causal_link` の行。
   * @returns 復元した {@link CausalLink}。
   */
  map(row: PCausalLinkRow): CausalLink {
    return new CausalLink({
      id: row.id,
      fromEventId: row.fromEventId,
      toEventId: row.toEventId,
      weight: new Weight(row.weight),
      order: row.sortOrder,
      sources: this.parseSources(row.sources),
    });
  }

  /**
   * `sources` JSON 列をドメイン {@link Source} の配列へ展開する。
   * @param raw - `sources` 列（JSON 文字列 or `null`）。
   * @returns 出典の配列。列が空・`null` なら空配列。
   */
  private parseSources(raw: string | null): Source[] {
    if (!raw) return [];
    const items = JSON.parse(raw) as SourceJson[];
    return items.map(
      (s) =>
        new Source({
          outlet: s.outlet,
          title: s.title,
          url: s.url,
          note: s.note,
          imageUrl: s.imageUrl ?? null,
        }),
    );
  }
}
