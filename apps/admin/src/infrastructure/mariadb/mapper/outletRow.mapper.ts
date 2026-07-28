import type { Mapper, Outlet } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { InferInsertModel } from "drizzle-orm";
import type { outlets } from "../schema/index.ts";

/** 編集元(MariaDB) `outlets` の INSERT 行型。 */
export type OutletInsert = InferInsertModel<typeof outlets>;

/**
 * ドメイン {@link Outlet} → 編集元(MariaDB) `outlets` 挿入行（T = 挿入行）。
 *
 * `name` は {@link packI18n} で JSON 文字列に畳む。下書きも保存するため `publish_status` を投影する。
 */
export class OutletRowMapper implements Mapper<Outlet, OutletInsert> {
  /**
   * ドメイン {@link Outlet} を `outlets` の挿入行へ写す。
   * @param outlet - 変換元の {@link Outlet}。
   * @returns `outlets` の挿入行。
   */
  map(outlet: Outlet): OutletInsert {
    return {
      id: outlet.id,
      slug: outlet.slug.value,
      name: packI18n(outlet.name),
      type: outlet.type,
      regionCode: outlet.regionCode,
      publishStatus: outlet.status,
    };
  }
}
