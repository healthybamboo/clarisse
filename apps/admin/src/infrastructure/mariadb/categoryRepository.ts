import type { Category } from "@clarisse/domain";
import { eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { CategoryRepository } from "../../application/ports/categoryRepository.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { CategoryMapper } from "./mapper/category.mapper.ts";
import { categories } from "./schema/index.ts";

/**
 * Category（共有マスタ）の MariaDB 読み取り実装（{@link CategoryRepository}）。
 */
@injectable()
export class MariaDbCategoryRepository implements CategoryRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.CATEGORY_MAPPER) private readonly mapper: CategoryMapper,
  ) {}

  /**
   * すべての Category を取得する。
   * @returns {@link Category} の配列。1 件も無ければ空配列。
   */
  async findAll(): Promise<Category[]> {
    const rows = await this.db.select().from(categories);
    return rows.map((row) => this.mapper.map(row));
  }

  /**
   * ID で Category を取得する。
   * @param id - Category の ID。
   * @returns 該当する {@link Category}。存在しなければ `null`。
   */
  async findById(id: string): Promise<Category | null> {
    const [row] = await this.db.select().from(categories).where(eq(categories.id, id));
    return row ? this.mapper.map(row) : null;
  }
}
