import type { Region } from "@clarisse/domain";

// 共有マスタ Region（配信国/地域）のリポジトリ契約。編集元(MariaDB) 専用で admin が唯一の消費者。
// 読み書き両方を使うのでポートは分割せず 1 つにまとめる。実装は infrastructure
// （MariaDbRegionRepository）。DI トークンは TOKENS.REGION_REPOSITORY。

/**
 * Region（配信国/地域マスタ）のリポジトリ契約（読み書き）。
 *
 * 永続化の詳細（SQL・ドライバ）は実装に閉じ、ドメイン型（{@link Region}）でやり取りする。
 */
export interface RegionRepository {
  /**
   * すべての地域を取得する。
   * @returns 地域の配列。1 件も無ければ空配列。
   */
  findAll(): Promise<Region[]>;

  /**
   * ID で 1 件の地域を取得する。
   * @param id - 取得する地域の ID。
   * @returns 該当する {@link Region}。存在しなければ `null`。
   */
  findById(id: string): Promise<Region | null>;

  /**
   * 地域を新規保存または更新する（upsert）。
   * @param region - 保存する {@link Region}。
   */
  save(region: Region): Promise<void>;

  /**
   * ID で地域を削除する。
   * @param id - 削除する地域の ID。
   */
  delete(id: string): Promise<void>;
}
