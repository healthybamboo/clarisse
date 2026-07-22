import { type Mapper, Region, RegionCode } from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import type { InferSelectModel } from "drizzle-orm";
import type { regions } from "../schema/index.ts";

/** 編集元(MariaDB) `regions` の SELECT 行型。 */
export type RegionRow = InferSelectModel<typeof regions>;

/**
 * 編集元(MariaDB) の行 → ドメイン {@link Region}（T = Region）。
 *
 * `name` は i18n JSON を {@link parseI18n} で展開する。`code` はスキーマ上ただの文字列なので、
 * 既知の {@link RegionCode} に解決する（未知の値はそのまま保持し、`Region.isValid()` が偽を返す）。
 */
export class RegionMapper implements Mapper<RegionRow, Region> {
  /**
   * `regions` の行をドメイン {@link Region} へ写す。
   * @param row - `regions` の行。
   * @returns 復元した {@link Region}。
   */
  map(row: RegionRow): Region {
    return new Region({
      id: row.id,
      code: this.toCode(row.code),
      name: parseI18n(row.name) ?? { en: "", ja: "" },
    });
  }

  /**
   * 行の `code` 文字列を {@link RegionCode} に解決する。
   * @param value - `regions.code` の値。
   * @returns 既知なら対応する {@link RegionCode}。未知なら値をそのまま保持した「不正なコード」。
   */
  private toCode(value: string): RegionCode {
    const known = Object.values(RegionCode).find((code) => code === value);
    return known ?? (value as RegionCode);
  }
}
