import { type Mapper, PositionValue, Stance, type StanceBucket } from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import type { PStanceRow } from "../schema/d1";

/**
 * D1 行 → ドメイン {@link Stance}（T = Stance）。
 *
 * `position_value` は {@link PositionValue} VO に包み、`bucket` は publish で書かれた信頼できる値
 * として {@link StanceBucket} に復元する。所有元の `opinion_map_id` はドメインには持たせない。
 */
export class StanceMapper implements Mapper<PStanceRow, Stance> {
  /**
   * `p_stance` 行をドメイン {@link Stance} へ写す。
   * @param row - `p_stance` の行。
   * @returns 復元した {@link Stance}。
   */
  map(row: PStanceRow): Stance {
    return new Stance({
      id: row.id,
      outletId: row.mediaOutletId,
      articleId: row.articleId,
      positionValue: new PositionValue(row.positionValue),
      bucket: row.bucket as StanceBucket,
      oneLine: parseI18n(row.oneLine) ?? { en: "", ja: "" },
      sourceUrl: row.sourceUrl,
    });
  }
}

/** 共有インスタンス。 */
export const stanceMapper = new StanceMapper();
