import { CausalLink, type Mapper, Source, Weight } from "@clarisse/domain";
import type { I18nText } from "@clarisse/i18n";
import type { InferSelectModel } from "drizzle-orm";
import type { causalLinks } from "../schema/index.ts";

/** `causal_links` の読み取り行（スキーマから派生）。 */
export type CausalLinkRow = InferSelectModel<typeof causalLinks>;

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
 * 編集元(MariaDB) 行 → ドメイン {@link CausalLink}（T = CausalLink）。
 */
export class CausalLinkMapper implements Mapper<CausalLinkRow, CausalLink> {
  /**
   * `causal_links` 行をドメイン {@link CausalLink} へ写す。
   * @param row - `causal_links` の行。
   * @returns 復元した {@link CausalLink}。
   */
  map(row: CausalLinkRow): CausalLink {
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
