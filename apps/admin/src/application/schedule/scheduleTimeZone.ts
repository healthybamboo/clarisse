// スケジュールの時刻を解釈するタイムゾーン。編集者は「毎日 3:00」を現地時間で考えるので、
// 保存する時刻（UTC）とは別に「どの地域の 3:00 か」を持つ。

/**
 * 画面で選べるタイムゾーン（IANA 名）。
 *
 * 世界中の全 IANA 名を選ばせても運用の役に立たないので、Clarisse の運用拠点と主要な配信先だけを
 * 並べる。**ここに無い値は保存できない**（境界の zod 検証が {@link isSupportedScheduleTimeZone}
 * を使って弾く）。
 */
export const SCHEDULE_TIME_ZONES: readonly string[] = [
  "UTC",
  "Asia/Tokyo",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
];

/**
 * 既定のタイムゾーン（未設定のスケジュールが使う）。
 */
export const DEFAULT_SCHEDULE_TIME_ZONE = "UTC";

/**
 * 指定のタイムゾーンが画面から選べる値かを判定する（純粋関数）。
 * @param timeZone - 判定する IANA タイムゾーン名。
 * @returns 選択肢に含まれていれば `true`。
 */
export function isSupportedScheduleTimeZone(timeZone: string): boolean {
  return SCHEDULE_TIME_ZONES.includes(timeZone);
}
