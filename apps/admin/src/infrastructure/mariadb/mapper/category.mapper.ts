import { Category, type Mapper, Slug } from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import { injectable } from "tsyringe";
import type { categories } from "../schema/index.ts";

type CategoryRow = typeof categories.$inferSelect;

/**
 * 編集元(MariaDB) の `categories` 行 → ドメイン {@link Category}（T = Category）。
 *
 * i18n の `name`（text/JSON）を {@link parseI18n} で展開し、`publish_status` をそのまま `status` に。
 * DI で解決する（`@injectable`）。
 */
@injectable()
export class CategoryMapper implements Mapper<CategoryRow, Category> {
  /**
   * `categories` 行をドメイン {@link Category} へ写す。
   * @param row - `categories` の行。
   * @returns 復元した {@link Category}。
   */
  map(row: CategoryRow): Category {
    return new Category({
      id: row.id,
      slug: new Slug(row.slug),
      name: parseI18n(row.name) ?? { en: "", ja: "" },
      colorToken: row.colorToken,
      status: row.publishStatus,
    });
  }
}
