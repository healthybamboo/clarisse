import type { AdSlot, Mapper } from "@clarisse/domain";
import { AdSlotMode } from "@clarisse/domain";
import type { PAdSlotInsert } from "../schema/d1";

/**
 * ドメイン {@link AdSlot} → D1 の挿入行（T = 挿入行なので AdSlotInsertMapper）。
 *
 * **直販以外の素材は配信しない。** モードを AdSense/停止へ戻したあとも素材列が残っていると、
 * 後で直販に戻したときに古い広告主のバナーが一瞬出うる。モードと素材の整合をここで断ち切る。
 */
export class AdSlotInsertMapper implements Mapper<AdSlot, PAdSlotInsert> {
  /**
   * 広告枠を挿入行へ写す。
   * @param slot - 配信する {@link AdSlot}。
   * @returns `p_ad_slot` の挿入行。
   */
  map(slot: AdSlot): PAdSlotInsert {
    const creative = slot.mode === AdSlotMode.Direct ? slot.creative : null;
    return {
      id: slot.key,
      mode: slot.mode,
      creativeImageUrl: creative?.imageUrl ?? null,
      creativeLinkUrl: creative?.linkUrl ?? null,
      creativeAdvertiser: creative?.advertiser ?? null,
      creativeAlt: creative?.alt ?? null,
    };
  }
}
