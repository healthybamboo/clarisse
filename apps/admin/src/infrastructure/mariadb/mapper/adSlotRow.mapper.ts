import type { AdSlot, Mapper } from "@clarisse/domain";
import type { InferInsertModel } from "drizzle-orm";
import { injectable } from "tsyringe";
import type { adSlots } from "../schema/index.ts";

/** `ad_slots` の挿入行型（スキーマから派生）。 */
export type AdSlotInsertRow = InferInsertModel<typeof adSlots>;

/**
 * ドメイン {@link AdSlot} → 編集元(MariaDB) の挿入行（T = 挿入行なので AdSlotRowMapper）。
 *
 * **編集元では素材を消さない。** 直販から AdSense に戻しても入力内容は残す（また戻すときに
 * 打ち直させない）。配信側で落とすのは D1 のマッパーの仕事で、こちらは編集内容の保存に徹する。
 */
@injectable()
export class AdSlotRowMapper implements Mapper<AdSlot, AdSlotInsertRow> {
  /**
   * 広告枠を挿入行へ写す。
   * @param slot - 保存する {@link AdSlot}。
   * @returns `ad_slots` の挿入行。
   */
  map(slot: AdSlot): AdSlotInsertRow {
    return {
      id: slot.key,
      mode: slot.mode,
      creativeImageUrl: slot.creative?.imageUrl ?? null,
      creativeLinkUrl: slot.creative?.linkUrl ?? null,
      creativeAdvertiser: slot.creative?.advertiser ?? null,
      creativeAlt: slot.creative?.alt ?? null,
      note: slot.note,
    };
  }
}
