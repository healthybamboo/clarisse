import type { Outlet } from "@clarisse/domain";

/**
 * ドメイン不変条件を満たさない Outlet を保存しようとしたときに送出されるエラー。
 *
 * `Outlet.isValid()` が偽のとき（slug 不正・表示名 EN 空・未知の種別）にユースケースが投げる。
 * interface 層はこれを 400 / フラッシュ表示に使える。
 */
export class OutletValidationError extends Error {
  /**
   * @param outlet - 検証に失敗した {@link Outlet}。
   */
  constructor(outlet: Outlet) {
    super(`invalid outlet ${outlet.id}: slug/name(EN)/type のいずれかが不正です`);
    this.name = "OutletValidationError";
  }
}
