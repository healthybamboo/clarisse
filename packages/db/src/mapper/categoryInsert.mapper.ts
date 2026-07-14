import type { Category, Mapper } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { PCategoryInsert } from "../schema/d1";

/**
 * ドメイン {@link Category} → D1 挿入行（T = `p_category` 挿入行）。
 *
 * `status` は投影しない（D1 は公開済みのみ）。`name` は {@link packI18n} で JSON 文字列に畳む。
 */
export class CategoryInsertMapper implements Mapper<Category, PCategoryInsert> {
  /**
   * ドメイン {@link Category} を `p_category` 挿入行へ写す。
   * @param category - 変換元の {@link Category}。
   * @returns `p_category` の挿入行。
   */
  map(category: Category): PCategoryInsert {
    return {
      id: category.id,
      slug: category.slug.value,
      name: packI18n(category.name),
      colorToken: category.colorToken,
    };
  }
}

/** 共有インスタンス。 */
export const categoryInsertMapper = new CategoryInsertMapper();
