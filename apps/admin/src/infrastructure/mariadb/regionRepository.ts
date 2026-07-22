import type { Region } from "@clarisse/domain";
import { eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { RegionRepository } from "../../application/ports/regionRepository.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { RegionMapper } from "./mapper/region.mapper.ts";
import type { RegionRowMapper } from "./mapper/regionRow.mapper.ts";
import { regions } from "./schema/index.ts";

/**
 * Region（配信国/地域マスタ）の MariaDB 実装（{@link RegionRepository}）。
 *
 * 単一テーブルなので、読み取りは {@link RegionMapper}、書き込みは {@link RegionRowMapper} で行↔ドメインを
 * 変換する。本クラスは問い合わせのみを担い、変換はマッパーに閉じる。
 */
@injectable()
export class MariaDbRegionRepository implements RegionRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.REGION_MAPPER) private readonly toDomain: RegionMapper,
    @inject(TOKENS.REGION_ROW_MAPPER) private readonly toRow: RegionRowMapper,
  ) {}

  /**
   * すべての地域を取得する。
   * @returns {@link Region} の配列。1 件も無ければ空配列。
   */
  async findAll(): Promise<Region[]> {
    const rows = await this.db.select().from(regions);
    return rows.map((row) => this.toDomain.map(row));
  }

  /**
   * ID で 1 件の地域を取得する。
   * @param id - 地域の ID。
   * @returns 該当する {@link Region}。存在しなければ `null`。
   */
  async findById(id: string): Promise<Region | null> {
    const [row] = await this.db.select().from(regions).where(eq(regions.id, id));
    return row ? this.toDomain.map(row) : null;
  }

  /**
   * 地域を upsert する（ID 衝突時は可変項目を更新）。
   * @param region - 保存する {@link Region}。
   */
  async save(region: Region): Promise<void> {
    const row = this.toRow.map(region);
    await this.db
      .insert(regions)
      .values(row)
      .onDuplicateKeyUpdate({ set: { code: row.code, name: row.name } });
  }

  /**
   * ID で地域を削除する。
   * @param id - 削除する地域の ID。
   */
  async delete(id: string): Promise<void> {
    await this.db.delete(regions).where(eq(regions.id, id));
  }
}
