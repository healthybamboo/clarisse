import type { Category } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { CategoryRepository } from "../../ports/categoryRepository.ts";

/**
 * すべての Category を取得するユースケース（一覧表示・フォームの選択肢用）。
 */
@injectable()
export class GetCategories {
  constructor(
    @inject(TOKENS.CATEGORY_REPOSITORY) private readonly categories: CategoryRepository,
  ) {}

  /**
   * すべての Category を取得する。
   * @returns Category の配列。1 件も無ければ空配列。
   */
  async execute(): Promise<Category[]> {
    return this.categories.findAll();
  }
}
