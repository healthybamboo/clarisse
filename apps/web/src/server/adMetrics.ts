// 広告の表示・クリックを Workers Analytics Engine に記録する（サーバ専用）。
//
// **D1 には書かない。** `writeDataPoint` は await 不要で応答を待たせないが、D1 への書き込みは
// 待つ必要があり、とくにクリック中継では「広告主のページへ着くまでの時間」に乗ってしまう。
// 表示のたびに書ける（＝インプレッションを実測できる）のも WAE を選ぶ理由。
import type { AdSlotKey } from "@clarisse/domain";

/** 記録するデータポイントの形（列の意味を 1 箇所に固定する）。 */
interface AdDataPoint {
  /** blob1: 枠の位置。blob2: 広告主（AdSense なら空）。 */
  blobs: [string, string];
  /** double1: 表示 1 件。double2: クリック 1 件。 */
  doubles: [number, number];
  /** サンプリングキー。枠ごとに偏りなく間引かれるようにする。 */
  indexes: [string];
}

/**
 * データポイントを書く（失敗しても呼び出し側を止めない）。
 * @param dataset - Analytics Engine のバインディング。未設定なら何もしない。
 * @param point - 記録する内容。
 */
function write(dataset: AnalyticsEngineDataset | undefined, point: AdDataPoint): void {
  if (!dataset) return;
  try {
    // **await しない。** ランタイムが裏で書くので、応答時間に一切乗らない。
    dataset.writeDataPoint(point);
  } catch {
    // 計測が落ちても広告の表示・遷移は続ける。
  }
}

/**
 * 広告枠が 1 回表示されたことを記録する。
 * @param dataset - Analytics Engine のバインディング。未設定なら何もしない。
 * @param slotKey - 枠の位置。
 * @param advertiser - 広告主名（AdSense なら空文字）。
 */
export function recordAdImpression(
  dataset: AnalyticsEngineDataset | undefined,
  slotKey: AdSlotKey,
  advertiser: string,
): void {
  write(dataset, { blobs: [slotKey, advertiser], doubles: [1, 0], indexes: [slotKey] });
}

/**
 * 広告が 1 回クリックされたことを記録する。
 * @param dataset - Analytics Engine のバインディング。未設定なら何もしない。
 * @param slotKey - 枠の位置。
 * @param advertiser - 広告主名。
 */
export function recordAdClick(
  dataset: AnalyticsEngineDataset | undefined,
  slotKey: AdSlotKey,
  advertiser: string,
): void {
  write(dataset, { blobs: [slotKey, advertiser], doubles: [0, 1], indexes: [slotKey] });
}
