// 広告の実績（表示・クリック）を読む契約。数えているのは reader（Workers Analytics Engine）で、
// admin から見ると外部の計測結果を読む形になる。実装は infrastructure。

/**
 * 枠 1 件ぶんの実績。
 * @property impressions - 期間内の表示回数。
 * @property clicks - 期間内のクリック数。
 */
export interface AdStats {
  impressions: number;
  clicks: number;
}

/**
 * 広告の実績を読む契約。
 */
export interface AdStatsSource {
  /**
   * 期間内の実績を枠ごとに集める。
   * @param days - さかのぼる日数。
   * @returns 枠キー → 実績。実績が無ければ空の Map。
   * @throws {Error} 読み取りに失敗した場合。
   */
  sumBySlot(days: number): Promise<Map<string, AdStats>>;
}
