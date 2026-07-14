import { Category, type Mapper, PublishStatus, Slug } from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import type { PCategoryRow } from "../schema/d1";

/**
 * D1 行 → ドメイン {@link Category}（T = Category）。
 *
 * D1 には公開済みの行だけが写るため、`status` は {@link PublishStatus.Published} 固定で復元する。
 * `name` は i18n JSON を {@link parseI18n} で展開する。
 */
export class CategoryMapper implements Mapper<PCategoryRow, Category> {
  /**
   * `p_category` 行をドメイン {@link Category} へ写す。
   * @param row - `p_category` の行。
   * @returns 復元した {@link Category}。
   */
  map(row: PCategoryRow): Category {
    return new Category({
      id: row.id,
      slug: new Slug(row.slug),
      name: parseI18n(row.name) ?? { en: "", ja: "" },
      colorToken: row.colorToken,
      status: PublishStatus.Published,
    });
  }
}

/** 共有インスタンス（`@clarisse/db` は DI を持たないため）。 */
export const categoryMapper = new CategoryMapper();
