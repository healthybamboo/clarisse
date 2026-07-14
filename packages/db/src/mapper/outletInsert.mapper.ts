import type { Mapper, Outlet } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { PMediaOutletInsert } from "../schema/d1";

/**
 * ドメイン {@link Outlet} → D1 挿入行（T = `p_media_outlet` 挿入行）。
 *
 * `status` は投影しない（D1 は公開済みのみ）。`name` は {@link packI18n} で JSON 文字列に畳む。
 */
export class OutletInsertMapper implements Mapper<Outlet, PMediaOutletInsert> {
  /**
   * ドメイン {@link Outlet} を `p_media_outlet` 挿入行へ写す。
   * @param outlet - 変換元の {@link Outlet}。
   * @returns `p_media_outlet` の挿入行。
   */
  map(outlet: Outlet): PMediaOutletInsert {
    return {
      id: outlet.id,
      slug: outlet.slug.value,
      name: packI18n(outlet.name),
      type: outlet.type,
    };
  }
}

/** 共有インスタンス。 */
export const outletInsertMapper = new OutletInsertMapper();
