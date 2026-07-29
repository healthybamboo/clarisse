// 公開日時（ISO 8601 UTC）を読者向けの表記へ整える純粋関数。I/O を持たない（lib/ の約束）。
// 表示は必ず UTC の暦日で決定する: サーバのローカルタイムゾーンに依存させない（環境で表示がぶれる）。
import type { Locale } from "@clarisse/i18n";

/** 英語表記の月名（`Date` のロケール依存を避けるため自前で持つ）。 */
const EN_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** ISO 8601 の日付部分（`YYYY-MM-DD`）。時刻・オフセットは表示に使わないので捨てる。 */
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ]|$)/;

/**
 * 公開日時（ISO 8601 UTC）を読者向けの日付表記へ整える。
 *
 * 文字列の日付部分（`YYYY-MM-DD`）だけを読むため、実行環境のタイムゾーンに依存せず決定的に
 * 同じ表記になる。`ja` は `2026年7月28日`、`en` は `July 28, 2026`（月名は英語固定）。
 * @param iso - `p_topic.published_at` などの ISO 8601 UTC 文字列。未公開なら `null`。
 * @param locale - 表記を決めるロケール。
 * @returns 整形済みの日付表記。`null`・空文字・日付として解釈できない文字列なら `null`。
 */
export function formatPublishedDate(iso: string | null, locale: Locale): string | null {
  if (!iso) return null;
  const matched = ISO_DATE.exec(iso);
  if (!matched) return null;

  const year = Number(matched[1]);
  const month = Number(matched[2]);
  const day = Number(matched[3]);

  // 2026-13-45 のような「形は合うが存在しない日付」を弾く（UTC で往復させて確認する）。
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }

  return locale === "ja"
    ? `${year}年${month}月${day}日`
    : `${EN_MONTHS[month - 1]} ${day}, ${year}`;
}
