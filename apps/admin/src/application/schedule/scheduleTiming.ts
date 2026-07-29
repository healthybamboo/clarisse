// 「選ぶだけの指定 → 次はいつ動くか」と「いま動かすべきか」を決める純粋関数。
//
// ここが定期生成の心臓部なので、**時刻は必ず引数で受け取る**（`new Date()` を呼ばない＝
// Clock を注入した呼び出し側から見て決定的にテストできる）。k8s の CronJob は「短い間隔で叩く
// だけのティッカー」で、実際に起動するかどうかの判断はすべてこの 2 関数が持つ。

import type { GenerationSchedule } from "./generationSchedule.ts";
import { ScheduleFrequency } from "./scheduleFrequency.ts";

/** 1 日の時間数（現地の 0 時を基準に等間隔スロットを刻む）。 */
const HOURS_PER_DAY = 24;

/**
 * 次回実行時刻の算出に必要な設定だけを抜き出した形。
 *
 * 保存済みの {@link GenerationSchedule} でも、画面から届いた保存前の入力でも同じ関数で扱えるよう、
 * 実行実績（`lastRunAt` 等）を含まない部分集合にする。
 */
export type ScheduleTiming = Pick<
  GenerationSchedule,
  "frequency" | "runHour" | "runMinute" | "intervalHours" | "timeZone"
>;

/**
 * ある瞬間の「現地の壁掛け時計」の値。
 * @property year - 年。
 * @property month - 月（1–12）。
 * @property day - 日（1–31）。
 * @property hour - 時（0–23）。
 * @property minute - 分（0–59）。
 * @property second - 秒（0–59）。
 */
interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/**
 * 「選ぶだけの指定」から次に起動すべき時刻を導く（純粋関数）。
 *
 * `Daily` は現地時間の `runHour:runMinute`、`EveryNHours` は現地の 0 時を基点に `intervalHours`
 * ごと（分は `runMinute`）のスロット。どちらも **`fromIso` より後（同時刻は含まない）の最初の
 * スロット**を返すので、実行直後に呼べばそのまま「次回」になる。
 * @param timing - 頻度・時刻・タイムゾーン（{@link ScheduleTiming}）。
 * @param fromIso - 基準時刻（ISO 8601 UTC）。通常は「いま」。
 * @returns 次回実行時刻（ISO 8601 UTC・秒精度）。
 * @throws {RangeError} `fromIso` が時刻として読めない場合。
 */
export function computeNextRunAt(timing: ScheduleTiming, fromIso: string): string {
  const from = new Date(fromIso);
  if (Number.isNaN(from.getTime())) {
    throw new RangeError(`基準時刻が不正です: ${fromIso}`);
  }
  const wall = wallClockOf(from, timing.timeZone);
  const slots =
    timing.frequency === ScheduleFrequency.Daily
      ? [timing.runHour, timing.runHour + HOURS_PER_DAY]
      : dailySlots(timing.intervalHours);

  for (const hour of slots) {
    // `Date.UTC` は 24 以上の「時」を翌日へ繰り上げるので、日付をまたぐスロットもそのまま書ける。
    const candidate = fromWallClock({ ...wall, hour, minute: timing.runMinute, second: 0 }, timing);
    if (candidate.getTime() > from.getTime()) return toIsoSeconds(candidate);
  }
  // ここに来るのは間隔が 24 の約数でない場合だけ（画面の選択肢では起きない）。翌日の 0 時に寄せる。
  const fallback = fromWallClock(
    { ...wall, hour: HOURS_PER_DAY, minute: timing.runMinute, second: 0 },
    timing,
  );
  return toIsoSeconds(fallback);
}

/**
 * いま定期生成を起動すべきかを判定する（純粋関数）。
 *
 * 起動するのは **4 つすべてを満たすとき**だけ: 有効になっている・次回実行時刻が決まっている・
 * その時刻に達している・その回をまだ実行していない。最後の条件があるので、ティッカーが同じ回に
 * 何度叩いても（前回実行の記録が進んでいる限り）二重に起動しない。
 * @param schedule - 保存済みのスケジュール設定。
 * @param nowIso - いまの時刻（ISO 8601 UTC。{@link import("../ports/clock.ts").Clock} 由来）。
 * @returns 起動すべきなら `true`。
 */
export function isScheduleDue(schedule: GenerationSchedule, nowIso: string): boolean {
  if (!schedule.enabled || schedule.nextRunAt === null) return false;
  const now = Date.parse(nowIso);
  const next = Date.parse(schedule.nextRunAt);
  if (Number.isNaN(now) || Number.isNaN(next)) return false;
  if (now < next) return false;
  if (schedule.lastRunAt === null) return true;
  // 前回実行が「今回の予定時刻」以降なら、この回は済んでいる（次回時刻の更新前に叩かれた場合の保険）。
  const last = Date.parse(schedule.lastRunAt);
  return Number.isNaN(last) ? true : last < next;
}

/**
 * 現地の 0 時を基点にした等間隔スロット（時）を作る。
 * @param intervalHours - 間隔（時間）。
 * @returns 0 から 24 までのスロット（昇順）。24 は翌日の 0 時を表す。
 */
function dailySlots(intervalHours: number): number[] {
  const step = Math.max(1, Math.trunc(intervalHours));
  const slots: number[] = [];
  for (let hour = 0; hour <= HOURS_PER_DAY; hour += step) slots.push(hour);
  return slots;
}

/**
 * ある瞬間を、指定タイムゾーンの壁掛け時計の値へ写す。
 * @param instant - 対象の瞬間。
 * @param timeZone - IANA タイムゾーン名。
 * @returns 現地の年月日時分秒（{@link WallClock}）。
 */
function wallClockOf(instant: Date, timeZone: string): WallClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const partValue = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  return {
    year: partValue("year"),
    month: partValue("month"),
    day: partValue("day"),
    hour: partValue("hour"),
    minute: partValue("minute"),
    second: partValue("second"),
  };
}

/**
 * 現地の壁掛け時計の値を、対応する瞬間（UTC）へ戻す。
 *
 * タイムゾーンの実オフセットは季節（夏時間）で変わるので、仮のオフセットで一度当たりを付け、
 * その瞬間のオフセットで引き直す（切り替え前後の 1 時間を跨いでも実用上ズレない）。
 * @param wall - 現地の年月日時分秒（`hour` は 24 以上でもよい＝翌日へ繰り上がる）。
 * @param timing - タイムゾーンを持つ設定。
 * @returns 対応する瞬間。
 */
function fromWallClock(wall: WallClock, timing: ScheduleTiming): Date {
  const naive = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  const firstOffset = zoneOffsetMs(new Date(naive), timing.timeZone);
  const candidate = new Date(naive - firstOffset);
  const secondOffset = zoneOffsetMs(candidate, timing.timeZone);
  return firstOffset === secondOffset ? candidate : new Date(naive - secondOffset);
}

/**
 * その瞬間におけるタイムゾーンの UTC オフセットを求める。
 * @param instant - 対象の瞬間。
 * @param timeZone - IANA タイムゾーン名。
 * @returns オフセット（ミリ秒。UTC より東が正）。
 */
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const wall = wallClockOf(instant, timeZone);
  const asUtc = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * 瞬間を ISO 8601 UTC・秒精度の文字列へ整える（永続化する形と揃える）。
 * @param instant - 対象の瞬間。
 * @returns `YYYY-MM-DDTHH:mm:ssZ` 形式の文字列。
 */
function toIsoSeconds(instant: Date): string {
  return `${instant.toISOString().slice(0, 19)}Z`;
}
