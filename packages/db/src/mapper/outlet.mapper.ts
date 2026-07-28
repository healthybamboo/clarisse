import {
  type Mapper,
  type MediaType,
  Outlet,
  PublishStatus,
  type RegionCode,
  Slug,
} from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import type { PMediaOutletRow } from "../schema/d1";

/**
 * D1 行 → ドメイン {@link Outlet}（T = Outlet）。
 *
 * D1 には公開済みの行だけが写るため `status` は {@link PublishStatus.Published} 固定。`type` は
 * {@link MediaType} の値（D1 の行は publish で書かれた信頼できる値なので絞り込みせず復元する）。
 */
export class OutletMapper implements Mapper<PMediaOutletRow, Outlet> {
  /**
   * `p_media_outlet` 行をドメイン {@link Outlet} へ写す。
   * @param row - `p_media_outlet` の行。
   * @returns 復元した {@link Outlet}。
   */
  map(row: PMediaOutletRow): Outlet {
    return new Outlet({
      id: row.id,
      slug: new Slug(row.slug),
      name: parseI18n(row.name) ?? { en: "", ja: "" },
      type: row.type as MediaType,
      regionCode: row.regionCode as RegionCode,
      status: PublishStatus.Published,
    });
  }
}
