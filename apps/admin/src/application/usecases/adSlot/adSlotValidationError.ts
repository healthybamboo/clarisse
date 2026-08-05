import type { AdSlot } from "@clarisse/domain";

/**
 * 広告枠の不変条件を満たさない設定を保存しようとしたときに送出するエラー。
 * @property slot - 受理できなかった {@link AdSlot}。
 */
export class AdSlotValidationError extends Error {
  readonly slot: AdSlot;

  /**
   * @param slot - 受理できなかった枠設定。
   */
  constructor(slot: AdSlot) {
    super(
      "広告枠の設定が不正です。直販を選ぶ場合は、画像 URL・リンク先 URL・広告主名（http/https）が" +
        "すべて必要です。",
    );
    this.name = "AdSlotValidationError";
    this.slot = slot;
  }
}
