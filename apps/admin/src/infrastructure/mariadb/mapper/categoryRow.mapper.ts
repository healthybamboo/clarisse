import type { Category, Mapper } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { InferInsertModel } from "drizzle-orm";
import type { categories } from "../schema/index.ts";

/** 編集元(MariaDB) `categories` の INSERT 行型。 */
export type CategoryInsert = InferInsertModel<typeof categories>;

/**
 * ドメイン {@link Category} → 編集元(MariaDB) `categories` 挿入行（T = 挿入行）。
 *
 * `name` は {@link packI18n} で JSON 文字列に畳み、`slug` は VO から素の文字列を取り出す。
 * 編集元は下書きも保持するため `publish_status` を投影する。
 */
export class CategoryRowMapper implements Mapper<Category, CategoryInsert> {
  /**
   * ドメイン {@link Category} を `categories` の挿入行へ写す。
   * @param category - 変換元の {@link Category}。
   * @returns `categories` の挿入行。
   */
  map(category: Category): CategoryInsert {
    return {
      id: category.id,
      slug: category.slug.value,
      name: packI18n(category.name),
      colorToken: category.colorToken,
      publishStatus: category.status,
    };
  }
}
