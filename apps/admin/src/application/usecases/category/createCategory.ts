import type { Category } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { CategoryRepository } from "../../ports/categoryRepository.ts";
import { CategoryValidationError } from "./categoryValidationError.ts";
import type { CategoryInputMapper } from "./mapper/categoryInput.mapper.ts";
import type { NewCategoryCommand } from "./newCategoryCommand.ts";

/**
 * Category を新規作成するユースケース。
 *
 * interface 層で検証済みのコマンドを受け取り、ドメイン {@link Category} へ写す → 不変条件を検証 →
 * 既存 ID が無いことを確認して保存する（生入力の parse は interface の責務で、ここでは行わない）。
 */
@injectable()
export class CreateCategory {
  constructor(
    @inject(TOKENS.CATEGORY_REPOSITORY) private readonly repository: CategoryRepository,
    @inject(TOKENS.CATEGORY_INPUT_MAPPER) private readonly mapper: CategoryInputMapper,
  ) {}

  /**
   * 検証済みコマンドを保存して、作成した Category を返す。
   * @param command - interface 層で検証済みの {@link NewCategoryCommand}。
   * @returns 作成した {@link Category}。
   * @throws {CategoryValidationError} ドメイン不変条件を満たさない場合。
   * @throws {Error} 同じ ID の Category が既に存在する場合。
   */
  async execute(command: NewCategoryCommand): Promise<Category> {
    const category = this.mapper.map(command);
    if (!category.isValid()) {
      throw new CategoryValidationError(category);
    }
    if (await this.repository.findById(category.id)) {
      throw new Error(`category already exists: ${category.id}`);
    }
    await this.repository.save(category);
    return category;
  }
}
