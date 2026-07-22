import type { Mapper, Region } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { InferInsertModel } from "drizzle-orm";
import type { regions } from "../schema/index.ts";

/** 編集元(MariaDB) `regions` の INSERT 行型。 */
export type RegionInsert = InferInsertModel<typeof regions>;

/**
 * ドメイン {@link Region} → 編集元(MariaDB) `regions` 挿入行（T = 挿入行）。
 *
 * `name` は {@link packI18n} で JSON 文字列に畳む。配信スコープの設定なので publish_status は持たない。
 */
export class RegionRowMapper implements Mapper<Region, RegionInsert> {
  /**
   * ドメイン {@link Region} を `regions` の挿入行へ写す。
   * @param region - 変換元の {@link Region}。
   * @returns `regions` の挿入行。
   */
  map(region: Region): RegionInsert {
    return {
      id: region.id,
      code: region.code,
      name: packI18n(region.name),
    };
  }
}
