import type { Category } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { CategoryRepository } from "../../ports/categoryRepository.ts";

/**
 * ID で 1 件の Category を取得するユースケース（編集フォームのプリフィル用）。
 */
@injectable()
export class GetCategory {
  constructor(
    @inject(TOKENS.CATEGORY_REPOSITORY) private readonly categories: CategoryRepository,
  ) {}

  /**
   * ID で Category を取得する。
   * @param id - 取得するカテゴリの ID。
   * @returns 該当する {@link Category}。存在しなければ `null`。
   */
  async execute(id: string): Promise<Category | null> {
    return this.categories.findById(id);
  }
}
