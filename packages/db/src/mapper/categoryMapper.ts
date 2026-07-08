import type { Category, Mapper } from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import type { CategoryRow } from "../rowTypes";

/**
 * D1 の categories 行 → ドメイン {@link Category}（T = Category）。
 */
export class CategoryMapper implements Mapper<CategoryRow, Category> {
  /**
   * D1 の行をドメインの {@link Category} へ写す。
   * @param row - D1 `categories` の 1 行。
   * @returns i18n 名を展開した {@link Category}。
   */
  map(row: CategoryRow): Category {
    return {
      id: row.id,
      slug: row.slug,
      name: parseI18n(row.name) ?? { en: row.slug, ja: row.slug },
      colorToken: row.colorToken,
      sortOrder: row.sortOrder,
    };
  }
}

/**
 * ステートレスな共有インスタンス。
 */
export const categoryMapper = new CategoryMapper();
