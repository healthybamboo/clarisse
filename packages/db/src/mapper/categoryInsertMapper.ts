import type { Category, Mapper } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { CategoryInsert } from "../rowTypes";

/**
 * ドメイン {@link Category} → D1 の INSERT 値（T = CategoryInsert）。
 */
export class CategoryInsertMapper implements Mapper<Category, CategoryInsert> {
  /**
   * ドメインの {@link Category} を D1 の INSERT 値へ写す。
   * @param category - 保存するドメイン Category。
   * @returns i18n 名を JSON 文字列へ畳んだ INSERT 値。
   */
  map(category: Category): CategoryInsert {
    return {
      id: category.id,
      slug: category.slug,
      name: packI18n(category.name),
      colorToken: category.colorToken ?? null,
      sortOrder: category.sortOrder ?? null,
    };
  }
}

/**
 * ステートレスな共有インスタンス。
 */
export const categoryInsertMapper = new CategoryInsertMapper();
