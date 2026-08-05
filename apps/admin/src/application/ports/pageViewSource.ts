// 実際の閲覧数を読むためのポート。消費側 admin の application 層に契約を置き、infrastructure
// （Cloudflare Web Analytics）が実装する。ランキングを編集ピックではなく実績で作るために使う。

/**
 * 1 パスぶんの閲覧実績。
 * @property path - サイト内のパス（例 `/issues/yen-160`）。クエリ・ホストは含まない。
 * @property visits - 期間内の訪問数。計測側の定義は「**サイトの外から入ってきた**回数」なので、
 *   サイト内リンクで読まれたぶんは数えない。順位付けには使わない（{@link views} を使う）。
 * @property views - 期間内のページビュー数。「どれだけ読まれたか」はこちら。
 */
export interface PagePathViews {
  path: string;
  visits: number;
  views: number;
}

/**
 * 閲覧実績を取る条件。
 * @property sinceIso - 集計開始（ISO 8601 UTC。この時刻以降）。
 * @property untilIso - 集計終了（ISO 8601 UTC。この時刻以前）。
 * @property limit - 取得するパス数の上限。
 * @property host - 集計対象のホスト名（例 `clarisse.news`）。**必ず指定する**——1 つの計測サイトが
 *   本番と staging の両方を覆っていることがあり、絞らないと本番の順位に staging の動作確認が
 *   混ざる（実際にそうなっていた）。`null` なら絞らない。
 */
export interface PageViewQuery {
  sinceIso: string;
  untilIso: string;
  limit: number;
  host: string | null;
}

/**
 * パス別の閲覧実績を読む契約。
 *
 * 実装は infrastructure（Cloudflare Web Analytics の GraphQL）。計測を繋いでいない環境では
 * アダプタ自体を登録しないので、消費側は「使えないこともある」前提で扱う。
 */
export interface PageViewSource {
  /**
   * 閲覧の多いパスを取る（ボットは除く）。
   * @param query - 集計条件（{@link PageViewQuery}）。
   * @returns PV の多い順に並べた {@link PagePathViews}。実績が無ければ空配列。
   * @throws {Error} 計測 API の呼び出しに失敗した場合。
   */
  topPaths(query: PageViewQuery): Promise<PagePathViews[]>;
}
