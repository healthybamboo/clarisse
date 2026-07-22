import type { Category } from "@clarisse/domain";

// 共有マスタ Category の読み取りポート（publish の閉包検証・投影で使う）。編集元(MariaDB) 専用なので
// admin の application 層に置く。実装は infrastructure。DI トークンは TOKENS.CATEGORY_REPOSITORY。

/**
 * Category（共有マスタ）の読み取りリポジトリ契約。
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
}
