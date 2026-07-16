import type { Outlet } from "@clarisse/domain";

// 共有マスタ Outlet（媒体）のリポジトリ契約。編集元(MariaDB) 専用で admin が唯一の消費者。読み書き
// 両方を使うのでポートは分割せず 1 つにまとめる。実装は infrastructure（MariaDbOutletRepository）。
// DI トークンは TOKENS.OUTLET_REPOSITORY。

/**
 * Outlet（媒体マスタ）のリポジトリ契約（読み書き）。
 *
 * 永続化の詳細（SQL・ドライバ）は実装に閉じ、ドメイン型（{@link Outlet}）でやり取りする。
 */
export interface OutletRepository {
  /**
   * すべての媒体を取得する。
   * @returns 媒体の配列。1 件も無ければ空配列。
   */
  findAll(): Promise<Outlet[]>;

  /**
   * ID で 1 件の媒体を取得する。
   * @param id - 取得する媒体の ID。
   * @returns 該当する {@link Outlet}。存在しなければ `null`。
   */
  findById(id: string): Promise<Outlet | null>;

  /**
   * 媒体を新規保存または更新する（upsert）。
   * @param outlet - 保存する {@link Outlet}。
   */
  save(outlet: Outlet): Promise<void>;

  /**
   * ID で媒体を削除する。
   * @param id - 削除する媒体の ID。
   */
  delete(id: string): Promise<void>;
}
