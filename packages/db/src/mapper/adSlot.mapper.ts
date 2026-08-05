import { AdCreative, AdSlot, type AdSlotKey, type AdSlotMode, type Mapper } from "@clarisse/domain";
import type { PAdSlotRow } from "../schema/d1";

/**
 * D1 の行 → ドメイン {@link AdSlot}（T = AdSlot なので AdSlotMapper）。
 *
 * 素材は 4 列すべてが揃ったときだけ組み立てる。片方だけ入った行は広告として成立しないので
 * `null` にし、その結果 `AdSlot.isValid()` が直販として弾く（壊れた行を黙って表示しない）。
 */
export class AdSlotMapper implements Mapper<PAdSlotRow, AdSlot> {
  /**
   * 行をドメインの広告枠へ写す。
   * @param row - `p_ad_slot` の行。
   * @returns 対応する {@link AdSlot}。
   */
  map(row: PAdSlotRow): AdSlot {
    return new AdSlot({
      key: row.id as AdSlotKey,
      mode: row.mode as AdSlotMode,
      creative: this.creativeOf(row),
      note: "",
    });
  }

  /**
   * 素材列から {@link AdCreative} を組み立てる。
   * @param row - `p_ad_slot` の行。
   * @returns 揃っていれば素材。1 つでも欠けていれば `null`。
   */
  private creativeOf(row: PAdSlotRow): AdCreative | null {
    if (!row.creativeImageUrl || !row.creativeLinkUrl || !row.creativeAdvertiser) return null;
    return new AdCreative({
      imageUrl: row.creativeImageUrl,
      linkUrl: row.creativeLinkUrl,
      advertiser: row.creativeAdvertiser,
      alt: row.creativeAlt ?? "",
    });
  }
}
