import type { Category } from "@clarisse/domain";
import type { CategoryRepository } from "../../../ports/categoryRepository.ts";

/**
 * ユースケーステスト用の in-memory {@link CategoryRepository} fake。
 */
export class InMemoryCategoryRepository implements CategoryRepository {
  readonly store = new Map<string, Category>();

  async findAll(): Promise<Category[]> {
    return [...this.store.values()];
  }

  async findById(id: string): Promise<Category | null> {
    return this.store.get(id) ?? null;
  }

  async save(category: Category): Promise<void> {
    this.store.set(category.id, category);
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}
