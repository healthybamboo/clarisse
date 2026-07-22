import type { Category } from "@clarisse/domain";

// 共有マスタ Category（記事カテゴリ）のリポジトリ契約。編集元(MariaDB) 専用で admin が唯一の消費者。
// 読み書き両方を使うのでポートは分割せず 1 つにまとめる。実装は infrastructure
// （MariaDbCategoryRepository）。DI トークンは TOKENS.CATEGORY_REPOSITORY。

/**
 * Category（記事カテゴリマスタ）のリポジトリ契約（読み書き）。
 *
 * 永続化の詳細（SQL・ドライバ）は実装に閉じ、ドメイン型（{@link Category}）でやり取りする。
 */
export interface CategoryRepository {
  /**
   * すべての Category を取得する。
   * @returns Category の配列。1 件も無ければ空配列。
   */
  findAll(): Promise<Category[]>;

  /**
   * ID で 1 件の Category を取得する。
   * @param id - 取得する Category の ID。
   * @returns 該当する {@link Category}。存在しなければ `null`。
   */
  findById(id: string): Promise<Category | null>;

  /**
   * カテゴリを新規保存または更新する（upsert）。
   * @param category - 保存する {@link Category}。
   */
  save(category: Category): Promise<void>;

  /**
   * ID でカテゴリを削除する。
   * @param id - 削除するカテゴリの ID。
   */
  delete(id: string): Promise<void>;
}
