import type { Region } from "@clarisse/domain";

/**
 * ドメイン不変条件を満たさない Region を保存しようとしたときに送出されるエラー。
 *
 * `Region.isValid()` が偽のとき（未知の地域コード・表示名 EN 空）にユースケースが投げる。
 * interface 層はこれを 400 / フラッシュ表示に使える。
 */
export class RegionValidationError extends Error {
  /**
   * @param region - 検証に失敗した {@link Region}。
   */
  constructor(region: Region) {
    super(`invalid region ${region.id}: code/name(EN) のいずれかが不正です`);
    this.name = "RegionValidationError";
  }
}
