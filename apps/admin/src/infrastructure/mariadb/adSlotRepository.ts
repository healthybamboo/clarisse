import type { AdSlot, AdSlotKey } from "@clarisse/domain";
import { eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { AdSlotRepository } from "../../application/ports/adSlotRepository.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { AdSlotMapper } from "./mapper/adSlot.mapper.ts";
import type { AdSlotRowMapper } from "./mapper/adSlotRow.mapper.ts";
import { adSlots } from "./schema/index.ts";

/**
 * 広告枠設定の MariaDB 実装（{@link AdSlotRepository}）。
 *
 * 単一テーブルなので、読み取りは {@link AdSlotMapper}、書き込みは {@link AdSlotRowMapper} で
 * 行↔ドメインを変換する。本クラスは問い合わせのみを担う。
 */
@injectable()
export class MariaDbAdSlotRepository implements AdSlotRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.AD_SLOT_MAPPER) private readonly toDomain: AdSlotMapper,
    @inject(TOKENS.AD_SLOT_ROW_MAPPER) private readonly toRow: AdSlotRowMapper,
  ) {}

  /**
   * すべての枠設定を取得する。
   * @returns {@link AdSlot} の配列。1 件も無ければ空配列。
   */
  async findAll(): Promise<AdSlot[]> {
    const rows = await this.db.select().from(adSlots);
    return rows.map((row) => this.toDomain.map(row));
  }

  /**
   * 枠キーで 1 件取得する。
   * @param key - 枠の位置。
   * @returns 該当する {@link AdSlot}。未設定なら `null`。
   */
  async findByKey(key: AdSlotKey): Promise<AdSlot | null> {
    const rows = await this.db.select().from(adSlots).where(eq(adSlots.id, key)).limit(1);
    const row = rows[0];
    return row ? this.toDomain.map(row) : null;
  }

  /**
   * 枠設定を保存する（upsert）。
   * @param slot - 保存する {@link AdSlot}。
   */
  async save(slot: AdSlot): Promise<void> {
    const row = this.toRow.map(slot);
    // 更新列は挿入行からそのまま導く。ここに列名を手で並べると、項目が増えたときに書き漏らして
    // 「保存したのに変わらない」が静かに起きる。
    const updatable = { ...row };
    // biome-ignore lint/performance/noDelete: 主キーは更新対象から外す
    delete (updatable as { id?: string }).id;
    await this.db.insert(adSlots).values(row).onDuplicateKeyUpdate({ set: updatable });
  }
}
