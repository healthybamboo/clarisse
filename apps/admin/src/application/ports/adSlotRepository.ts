import type { AdSlot, AdSlotKey } from "@clarisse/domain";

// 広告枠設定のリポジトリ契約。編集元(MariaDB) 専用で admin が唯一の消費者なので application 層に置く。
// 実装は infrastructure（MariaDbAdSlotRepository）。DI トークンは TOKENS.AD_SLOT_REPOSITORY。

/**
 * 広告枠設定のリポジトリ契約（読み書き）。
 */
export interface AdSlotRepository {
  /**
   * すべての枠設定を取得する。
   * @returns {@link AdSlot} の配列。1 件も無ければ空配列（＝どの枠も未設定）。
   */
  findAll(): Promise<AdSlot[]>;

  /**
   * 枠キーで 1 件取得する。
   * @param key - 枠の位置。
   * @returns 該当する {@link AdSlot}。未設定なら `null`。
   */
  findByKey(key: AdSlotKey): Promise<AdSlot | null>;

  /**
   * 枠設定を保存する（upsert）。
   * @param slot - 保存する {@link AdSlot}。
   */
  save(slot: AdSlot): Promise<void>;
}
