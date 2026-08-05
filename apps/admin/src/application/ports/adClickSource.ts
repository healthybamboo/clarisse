// 直販広告のクリック実績を読む契約。数えているのは reader（D1 の m_ad_click）なので、
// admin から見ると**外部の計測結果を読む**形になる。実装は infrastructure（D1）。

/**
 * 直販広告のクリック実績を読む契約。
 */
export interface AdClickSource {
  /**
   * 期間内のクリック数を枠ごとに合計する。
   * @param sinceDay - 集計開始日（`YYYY-MM-DD`・この日を含む）。
   * @returns 枠キー → クリック数。実績が無ければ空の Map。
   * @throws {Error} 読み取りに失敗した場合。
   */
  sumBySlot(sinceDay: string): Promise<Map<string, number>>;
}
