// 意見マップパネルのビューモデル（表示用に解決済みの型）。ロジック（loader）とは分けて定義する。

/**
 * 各媒体の立場（軸上の 1 点。ロケール解決済み）。
 * @property outletName 媒体の表示名（ロケール解決済み）。
 * @property outletType 媒体種別（enum 値）。
 * @property oneLine 立場の一言要約（ロケール解決済み）。
 * @property sourceUrl 原典 URL。
 * @property positionPct 軸上の位置（0–100。左＝是正、右＝容認）。
 * @property bucket 表示バケット（`LEFT` / `NEUTRAL` / `RIGHT`）。
 * @property imageUrl 出典記事の代表画像（og:image）。無ければ `null`。
 */
export interface StanceView {
  outletName: string;
  outletType: string;
  oneLine: string;
  sourceUrl: string;
  positionPct: number;
  bucket: string;
  imageUrl: string | null;
}

/**
 * issue に対する各媒体の意見マップ（立場をスペクトラムに配置。ロケール解決済み）。
 *
 * 論点は issue そのものなので個別の問いは持たない（1 issue 1 マップ）。
 * @property opinionMapId 意見マップ ID。
 * @property leftPole 軸の左端ラベル（ロケール解決済み）。
 * @property rightPole 軸の右端ラベル（ロケール解決済み）。
 * @property stances 各媒体の立場（位置の昇順）。
 * @property leftCount 是正（`LEFT`）の件数。
 * @property neutralCount 中立（`NEUTRAL`）の件数。
 * @property rightCount 容認（`RIGHT`）の件数。
 * @property analyzedCount 分析した立場の総数。
 */
export interface OpinionMapView {
  opinionMapId: string;
  leftPole: string;
  rightPole: string;
  stances: StanceView[];
  leftCount: number;
  neutralCount: number;
  rightCount: number;
  analyzedCount: number;
}
