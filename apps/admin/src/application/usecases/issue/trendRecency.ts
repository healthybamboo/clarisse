// トレンド候補の「新しさ」の判定（純粋関数）。中心に据えるニュースが古いと、記事がトレンドとして
// 成立しない——原因や背景は何年前でもよいが、**中心の事象そのものは直近**でなければならない。
import { parseTrendDate } from "./trendDate.ts";

/**
 * 中心のニュースとして認める新しさ（日数）。
 *
 * 「トレンド」と言える範囲を 1 週間とする。これより古い出来事は、因果マップの原因側に置くぶんには
 * 問題ないが、記事の中心に据えると「いまの話」ではなくなる。
 */
export const TREND_RECENCY_DAYS = 7;

/** 1 日のミリ秒数。 */
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 日付表記を UTC の時刻値（暦日に丸めたもの）にする。
 *
 * 書式のゆらぎは {@link parseTrendDate} が吸収する（`/` 区切り・和文・月名表記など）。
 * @param value - 日付表記。
 * @returns 時刻値（ms）。解釈できなければ `null`。
 */
function toTime(value: string): number | null {
  const day = parseTrendDate(value);
  if (day === null) return null;
  // 日付だけの表記はゾーンが無い。UTC の 0 時として読む（実行環境の TZ で判定がぶれないように）。
  const time = new Date(`${day}T00:00:00Z`).getTime();
  if (Number.isNaN(time)) return null;
  // **暦日**で比べる。「7 日以内」は日単位の感覚なので、時刻まで含めて引くと 7 日前の朝の
  // ニュースが「7 日と数時間前」になって落ちてしまう。両辺を UTC の 0 時へ丸めて日数で比べる。
  return Math.floor(time / DAY_MS) * DAY_MS;
}

/**
 * 中心に据えてよい新しさかを判定する（純粋関数）。
 *
 * **日付が分からないものは新しくない扱いにする**。判定できないものを通すと、モデルが日付を
 * 書かないだけで古いニュースが素通りしてしまうため（守りたいのは「中心が古くない」こと）。
 * @param occurredOn - 出来事の日付（`YYYY-MM-DD` or ISO 8601）。不明なら `null`。
 * @param asOfIso - 判定の基準時刻（ISO 8601 UTC。ふつうは「いま」）。
 * @param withinDays - 何日前までを新しいとみなすか。既定は {@link TREND_RECENCY_DAYS}。
 * @returns 基準時刻から `withinDays` 日以内なら `true`。日付不明・解釈不能・未来すぎるなら `false`。
 */
export function isRecentTrend(
  occurredOn: string | null,
  asOfIso: string,
  withinDays: number = TREND_RECENCY_DAYS,
): boolean {
  if (occurredOn === null) return false;
  const occurred = toTime(occurredOn);
  const asOf = toTime(asOfIso);
  if (occurred === null || asOf === null) return false;
  // 未来の日付は誤り（あるいは作り話）なので通さない。1 日ぶんだけは時差のゆらぎとして許す。
  if (occurred > asOf + DAY_MS) return false;
  return asOf - occurred <= withinDays * DAY_MS;
}
