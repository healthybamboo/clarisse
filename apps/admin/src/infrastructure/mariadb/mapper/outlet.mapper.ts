import { type Mapper, Outlet, Slug } from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import type { InferSelectModel } from "drizzle-orm";
import type { outlets } from "../schema/index.ts";

/** 編集元(MariaDB) `outlets` の SELECT 行型。 */
export type OutletRow = InferSelectModel<typeof outlets>;

/**
 * 編集元(MariaDB) の行 → ドメイン {@link Outlet}（T = Outlet）。
 *
 * `name` は i18n JSON を {@link parseI18n} で展開する。`type`/`publish_status` はスキーマの `$type`
 * で enum 型付き。
 */
export class OutletMapper implements Mapper<OutletRow, Outlet> {
  /**
   * `outlets` の行をドメイン {@link Outlet} へ写す。
   * @param row - `outlets` の行。
   * @returns 復元した {@link Outlet}。
   */
  map(row: OutletRow): Outlet {
    return new Outlet({
      id: row.id,
      slug: new Slug(row.slug),
      name: parseI18n(row.name) ?? { en: "", ja: "" },
      type: row.type,
      regionCode: row.regionCode,
      status: row.publishStatus,
    });
  }
}
