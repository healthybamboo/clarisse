import type { Category } from "@clarisse/domain";
import { eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { CategoryRepository } from "../../application/ports/categoryRepository.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { CategoryMapper } from "./mapper/category.mapper.ts";
import type { CategoryRowMapper } from "./mapper/categoryRow.mapper.ts";
import { categories } from "./schema/index.ts";

/**
 * Category（記事カテゴリマスタ）の MariaDB 実装（{@link CategoryRepository}）。
 *
 * 単一テーブルなので、読み取りは {@link CategoryMapper}、書き込みは {@link CategoryRowMapper} で
 * 行↔ドメインを変換する。本クラスは問い合わせのみを担い、変換はマッパーに閉じる。
 */
@injectable()
export class MariaDbCategoryRepository implements CategoryRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.CATEGORY_MAPPER) private readonly toDomain: CategoryMapper,
    @inject(TOKENS.CATEGORY_ROW_MAPPER) private readonly toRow: CategoryRowMapper,
  ) {}

  /**
   * すべての Category を取得する。
   * @returns {@link Category} の配列。1 件も無ければ空配列。
   */
  async findAll(): Promise<Category[]> {
    const rows = await this.db.select().from(categories);
    return rows.map((row) => this.toDomain.map(row));
  }

  /**
   * ID で Category を取得する。
   * @param id - Category の ID。
   * @returns 該当する {@link Category}。存在しなければ `null`。
   */
  async findById(id: string): Promise<Category | null> {
    const [row] = await this.db.select().from(categories).where(eq(categories.id, id));
    return row ? this.toDomain.map(row) : null;
  }

  /**
   * カテゴリを upsert する（ID 衝突時は可変項目を更新）。
   * @param category - 保存する {@link Category}。
   */
  async save(category: Category): Promise<void> {
    const row = this.toRow.map(category);
    await this.db
      .insert(categories)
      .values(row)
      .onDuplicateKeyUpdate({
        set: {
          slug: row.slug,
          name: row.name,
          colorToken: row.colorToken,
          publishStatus: row.publishStatus,
        },
      });
  }

  /**
   * ID でカテゴリを削除する。
   * @param id - 削除するカテゴリの ID。
   */
  async delete(id: string): Promise<void> {
    await this.db.delete(categories).where(eq(categories.id, id));
  }
}
