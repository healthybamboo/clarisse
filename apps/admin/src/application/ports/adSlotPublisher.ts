import type { AdSlot } from "@clarisse/domain";

// 広告枠設定を配信キャッシュ（D1）へ反映する契約。admin が唯一の消費者。

/**
 * 広告枠設定を配信キャッシュへ反映する契約。
 */
export interface AdSlotPublisher {
  /**
   * 枠設定を配信する（upsert）。
   *
   * 枠は位置ごとに 1 行で増減しないので、総入れ替えではなく 1 件ずつ上書きする。
   * @param slot - 配信する {@link AdSlot}。
   */
  publish(slot: AdSlot): Promise<void>;
}
