// AI が返した「出来事の日付」を読む（純粋関数）。
//
// スキーマでは `YYYY-MM-DD` を求めているが、モデルは実際には `2026/07/28`・`2026年7月28日`・
// `July 28, 2026` のような書式でも返してくる。厳密に 1 書式しか読まないと**書式違いだけで
// 「日付不明」になり、鮮度フィルタが全件を落とす**（実際にそれが起きた）。読める形を広げる。

/** 月名（英語）→ 月番号。省略形（`Jan`）も先頭 3 文字で引ける。 */
const MONTHS: Readonly<Record<string, number>> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

/**
 * 年月日を `YYYY-MM-DD` に整える。
 * @param year - 年。
 * @param month - 月（1–12）。
 * @param day - 日（1–31）。
 * @returns `YYYY-MM-DD`。範囲外なら `null`。
 */
function pad(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * AI が返した日付表記を `YYYY-MM-DD` へ正規化する（純粋関数）。
 *
 * 読める形:
 * - `2026-07-28` / `2026-7-8`（ISO の時刻・ゾーン付きも先頭の日付だけ採る）
 * - `2026/07/28`（`/` 区切り）
 * - `2026年7月28日`（和文表記）
 * - `July 28, 2026` / `Jul 28 2026` / `28 July 2026`（月名表記）
 *
 * **年が先に来ない `07/28/2026` 形式は読まない**——月日の順が国で逆になり、取り違えると
 * 判定が静かに狂うため（読めない＝日付不明として扱う方が安全）。
 * @param value - モデルが返した日付表記。`null`/空なら不明。
 * @returns `YYYY-MM-DD`。読めなければ `null`。
 */
export function parseTrendDate(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const text = value.trim();
  if (text.length === 0) return null;

  // 2026-07-28 / 2026-7-8 / 2026/07/28 / 2026.07.28（ISO の時刻付きも先頭だけ拾う）
  const ymd = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (ymd) return pad(Number(ymd[1]), Number(ymd[2]), Number(ymd[3]));

  // 2026年7月28日
  const ja = text.match(/^(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
  if (ja) return pad(Number(ja[1]), Number(ja[2]), Number(ja[3]));

  // July 28, 2026 / Jul 28 2026
  const mdy = text.match(/^([A-Za-z]{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/);
  if (mdy) {
    const month = MONTHS[mdy[1].slice(0, 3).toLowerCase()];
    if (month !== undefined) return pad(Number(mdy[3]), month, Number(mdy[2]));
  }

  // 28 July 2026
  const dmy = text.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,})\.?,?\s+(\d{4})/);
  if (dmy) {
    const month = MONTHS[dmy[2].slice(0, 3).toLowerCase()];
    if (month !== undefined) return pad(Number(dmy[3]), month, Number(dmy[1]));
  }

  return null;
}
