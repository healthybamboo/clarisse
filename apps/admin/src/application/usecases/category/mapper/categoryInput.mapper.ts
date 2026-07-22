import { Category, type Mapper, Slug } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { NewCategoryCommand } from "../newCategoryCommand.ts";

/**
 * 検証済みコマンド（{@link NewCategoryCommand}）→ ドメイン {@link Category}（T = Category）。
 *
 * slug は VO の `Slug.of` で境界検証する（不正なら `InvalidSlugError` を送出）。表示名・カラートークン・
 * 状態は検証済みの値をそのまま用いる。DI で解決する（`@injectable`）。
 */
@injectable()
export class CategoryInputMapper implements Mapper<NewCategoryCommand, Category> {
  /**
   * 検証済みコマンドをドメイン {@link Category} へ写す。
   * @param input - interface 層で検証済みの {@link NewCategoryCommand}。
   * @returns 構築した {@link Category}。
   * @throws {import("@clarisse/domain").InvalidValueError} slug が不正な場合。
   */
  map(input: NewCategoryCommand): Category {
    return new Category({
      id: input.id,
      slug: Slug.of(input.slug),
      name: input.name,
      colorToken: input.colorToken,
      status: input.status,
    });
  }
}
