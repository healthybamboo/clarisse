import type { Outlet } from "@clarisse/domain";
import { eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { OutletRepository } from "../../application/ports/outletRepository.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { OutletMapper } from "./mapper/outlet.mapper.ts";
import type { OutletRowMapper } from "./mapper/outletRow.mapper.ts";
import { outlets } from "./schema/index.ts";

/**
 * Outlet（媒体マスタ）の MariaDB 実装（{@link OutletRepository}）。
 *
 * 単一テーブルなので、読み取りは {@link OutletMapper}、書き込みは {@link OutletRowMapper} で行↔ドメインを
 * 変換する。本クラスは問い合わせのみを担い、変換はマッパーに閉じる。
 */
@injectable()
export class MariaDbOutletRepository implements OutletRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.OUTLET_MAPPER) private readonly toDomain: OutletMapper,
    @inject(TOKENS.OUTLET_ROW_MAPPER) private readonly toRow: OutletRowMapper,
  ) {}

  /**
   * すべての媒体を取得する。
   * @returns {@link Outlet} の配列。1 件も無ければ空配列。
   */
  async findAll(): Promise<Outlet[]> {
    const rows = await this.db.select().from(outlets);
    return rows.map((row) => this.toDomain.map(row));
  }

  /**
   * ID で 1 件の媒体を取得する。
   * @param id - 媒体の ID。
   * @returns 該当する {@link Outlet}。存在しなければ `null`。
   */
  async findById(id: string): Promise<Outlet | null> {
    const [row] = await this.db.select().from(outlets).where(eq(outlets.id, id));
    return row ? this.toDomain.map(row) : null;
  }

  /**
   * 媒体を upsert する（ID 衝突時は可変項目を更新）。
   * @param outlet - 保存する {@link Outlet}。
   */
  async save(outlet: Outlet): Promise<void> {
    const row = this.toRow.map(outlet);
    await this.db
      .insert(outlets)
      .values(row)
      .onDuplicateKeyUpdate({
        set: { slug: row.slug, name: row.name, type: row.type, publishStatus: row.publishStatus },
      });
  }

  /**
   * ID で媒体を削除する。
   * @param id - 削除する媒体の ID。
   */
  async delete(id: string): Promise<void> {
    await this.db.delete(outlets).where(eq(outlets.id, id));
  }
}
