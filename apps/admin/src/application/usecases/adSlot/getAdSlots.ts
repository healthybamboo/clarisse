import { AdSlot, AdSlotKey, AdSlotMode } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { AdSlotRepository } from "../../ports/adSlotRepository.ts";

/**
 * すべての広告枠を取得するユースケース（画面の一覧用）。
 *
 * **枠は位置で固定なので、保存されていない枠も既定値で埋めて返す。** 保存済みのものだけを返すと
 * 画面に「まだ触っていない枠」が出ず、そこに何が出ているのか（＝AdSense）が分からなくなる。
 */
@injectable()
export class GetAdSlots {
  constructor(@inject(TOKENS.AD_SLOT_REPOSITORY) private readonly repository: AdSlotRepository) {}

  /**
   * 全枠を既定値で埋めて取得する。
   * @returns 枠キーの定義順に並べた {@link AdSlot}。
   */
  async execute(): Promise<AdSlot[]> {
    const saved = new Map((await this.repository.findAll()).map((slot) => [slot.key, slot]));
    return Object.values(AdSlotKey).map(
      (key) =>
        saved.get(key) ?? new AdSlot({ key, mode: AdSlotMode.AdSense, creative: null, note: "" }),
    );
  }
}
