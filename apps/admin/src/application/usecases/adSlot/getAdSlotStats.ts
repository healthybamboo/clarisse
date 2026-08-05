import { AdSlotKey } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { AdClickSource } from "../../ports/adClickSource.ts";
import type { Clock } from "../../ports/clock.ts";
import type { PageViewSource } from "../../ports/pageViewSource.ts";

/** 実績を見る期間（日数）。ランキングと揃える。 */
const WINDOW_DAYS = 7;

/** 枠が載っているページのパス（PV の分母をここから拾う）。 */
const SLOT_PATHS: Readonly<Record<AdSlotKey, { prefix: string; exact: boolean }>> = {
  // トップは 1 ページなので完全一致。
  [AdSlotKey.TopBelowStories]: { prefix: "/", exact: true },
  // 記事ページは記事ごとに違うので、`/issues/` から始まるパスの PV を合計する。
  [AdSlotKey.ArticleBelowMap]: { prefix: "/issues/", exact: false },
};

/**
 * 枠 1 件ぶんの実績。
 * @property clicks - 期間内のクリック数。
 * @property views - 枠が載っているページの期間内 PV。計測が未設定なら `null`。
 */
export interface AdSlotStats {
  clicks: number;
  views: number | null;
}

/**
 * 広告枠の実績（クリック数と、枠が載っているページの PV）を集めるユースケース。
 *
 * **インプレッションは数えていない。** 表示のたびに D1 へ書くと、クリックと違って桁が変わる
 * （ページビューと同じ回数の書き込みになる）。代わりに**枠が載っているページの PV** を分母に使う。
 * スクロールされず枠が画面に入らなかった分も含むので、**CTR は実際より低めに出る**——画面側で
 * その旨を添える。
 */
@injectable()
export class GetAdSlotStats {
  constructor(
    @inject(TOKENS.AD_CLICK_SOURCE) private readonly clicks: AdClickSource,
    @inject(TOKENS.CLOCK) private readonly clock: Clock,
    @inject(TOKENS.PAGE_VIEW_SOURCE_OPTIONAL) private readonly pageViews: PageViewSource | null,
  ) {}

  /**
   * 枠ごとの実績を集める。
   * @returns 枠キー → 実績。取得に失敗した項目は 0 / `null` として返す（画面を落とさない）。
   */
  async execute(): Promise<Map<string, AdSlotStats>> {
    const untilIso = this.clock.nowIso();
    const sinceIso = new Date(
      new Date(untilIso).getTime() - WINDOW_DAYS * 24 * 60 * 60 * 1000,
    ).toISOString();

    const clicks = await this.clicks.sumBySlot(sinceIso.slice(0, 10)).catch(() => new Map());
    const paths = this.pageViews
      ? await this.pageViews
          .topPaths({ sinceIso, untilIso, limit: 1000, host: null })
          .catch(() => null)
      : null;

    return new Map(
      Object.values(AdSlotKey).map((key) => [
        key,
        {
          clicks: clicks.get(key) ?? 0,
          views: paths === null ? null : this.viewsOf(paths, key),
        },
      ]),
    );
  }

  /**
   * 枠が載っているページの PV を合計する。
   * @param paths - 計測が返したパス別 PV。
   * @param key - 枠の位置。
   * @returns 合計 PV。
   */
  private viewsOf(paths: { path: string; views: number }[], key: AdSlotKey): number {
    const rule = SLOT_PATHS[key];
    return paths
      .filter((row) => (rule.exact ? row.path === rule.prefix : row.path.startsWith(rule.prefix)))
      .reduce((sum, row) => sum + row.views, 0);
  }
}
