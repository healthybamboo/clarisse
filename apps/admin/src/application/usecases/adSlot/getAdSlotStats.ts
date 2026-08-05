import { AdSlotKey } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { AdStatsSource } from "../../ports/adStatsSource.ts";

/** 実績を見る期間（日数）。ランキングと揃える。 */
const WINDOW_DAYS = 7;

/**
 * 枠 1 件ぶんの実績。
 * @property impressions - 期間内の表示回数。
 * @property clicks - 期間内のクリック数。
 */
export interface AdSlotStats {
  impressions: number;
  clicks: number;
}

/**
 * 広告枠の実績（表示回数とクリック数）を集めるユースケース。
 *
 * **どちらも実測値**。以前はインプレッションを「枠が載っているページの PV」で見積もっていたが、
 * 計測を Workers Analytics Engine に移したので、実際に描いた回数をそのまま数えられる
 * （`writeDataPoint` は応答を待たせないので、表示のたびに書いても遅くならない）。
 */
@injectable()
export class GetAdSlotStats {
  constructor(@inject(TOKENS.AD_STATS_SOURCE) private readonly stats: AdStatsSource) {}

  /**
   * 枠ごとの実績を集める。
   * @returns 枠キー → 実績。取得に失敗したら全枠 0 として返す（画面を落とさない）。
   */
  async execute(): Promise<Map<string, AdSlotStats>> {
    const measured = await this.stats.sumBySlot(WINDOW_DAYS).catch(() => new Map());
    return new Map(
      Object.values(AdSlotKey).map((key) => [
        key,
        measured.get(key) ?? { impressions: 0, clicks: 0 },
      ]),
    );
  }
}
