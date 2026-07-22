import type { Category } from "@clarisse/domain";

/**
 * ドメイン不変条件を満たさない Category を保存しようとしたときに送出されるエラー。
 *
 * `Category.isValid()` が偽のとき（slug 不正・表示名 EN 空・カラートークン空）にユースケースが投げる。
 * interface 層はこれを 400 / フラッシュ表示に使える。
 */
export class CategoryValidationError extends Error {
  /**
   * @param category - 検証に失敗した {@link Category}。
   */
  constructor(category: Category) {
    super(`invalid category ${category.id}: slug/name(EN)/colorToken のいずれかが不正です`);
    this.name = "CategoryValidationError";
  }
}
