import { AdCreative, AdSlot, type AdSlotKey, type AdSlotMode, type Mapper } from "@clarisse/domain";
import type { InferSelectModel } from "drizzle-orm";
import { injectable } from "tsyringe";
import type { adSlots } from "../schema/index.ts";

/** `ad_slots` の行型（スキーマから派生）。 */
export type AdSlotRow = InferSelectModel<typeof adSlots>;

/**
 * 編集元(MariaDB) の行 → ドメイン {@link AdSlot}（T = AdSlot なので AdSlotMapper）。
 *
 * 素材は 3 つの必須列が揃ったときだけ組み立てる。欠けた行から無理に作ると、押せないバナーや
 * 誰の広告か分からないバナーになる。欠けていれば `null` にし、ドメインの不変条件に判断を委ねる。
 */
@injectable()
export class AdSlotMapper implements Mapper<AdSlotRow, AdSlot> {
  /**
   * 行をドメインの広告枠へ写す。
   * @param row - `ad_slots` の行。
   * @returns 対応する {@link AdSlot}。
   */
  map(row: AdSlotRow): AdSlot {
    return new AdSlot({
      key: row.id as AdSlotKey,
      mode: row.mode as AdSlotMode,
      creative: this.creativeOf(row),
      note: row.note ?? "",
    });
  }

  /**
   * 素材列から {@link AdCreative} を組み立てる。
   * @param row - `ad_slots` の行。
   * @returns 揃っていれば素材。1 つでも欠けていれば `null`。
   */
  private creativeOf(row: AdSlotRow): AdCreative | null {
    if (!row.creativeImageUrl || !row.creativeLinkUrl || !row.creativeAdvertiser) return null;
    return new AdCreative({
      imageUrl: row.creativeImageUrl,
      linkUrl: row.creativeLinkUrl,
      advertiser: row.creativeAdvertiser,
      alt: row.creativeAlt ?? "",
    });
  }
}
