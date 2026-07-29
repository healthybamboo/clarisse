import { ScheduleFrequency } from "./scheduleFrequency.ts";
import { DEFAULT_SCHEDULE_TIME_ZONE } from "./scheduleTimeZone.ts";

/**
 * 定期生成のスケジュール設定（画面が編集し、ティッカーが読む運用 DTO）。
 *
 * **cron 式は持たない**。編集者は「毎日 3:00」「6 時間ごと」のように選ぶだけで、その意味を
 * `frequency` / `runHour` / `runMinute` / `intervalHours` / `timeZone` で表す。実行判定に使う
 * 「次はいつか」は {@link import("./scheduleTiming.ts").computeNextRunAt} が導出して
 * `nextRunAt` に畳んで持つ（判定側は毎回の再計算をしなくてよい）。
 * @property enabled - 定期生成を動かすなら `true`。`false` なら何が保存されていても起動しない。
 * @property frequency - 間隔の決め方（{@link ScheduleFrequency}）。
 * @property runHour - 実行時刻の「時」（0–23・`timeZone` の現地時間）。`Daily` のときに使う。
 * @property runMinute - 実行時刻の「分」（0/15/30/45・現地時間）。両方の頻度で使う。
 * @property intervalHours - 「N 時間ごと」の N（24 の約数）。`EveryNHours` のときに使う。
 * @property timeZone - 時刻を解釈するタイムゾーン（IANA 名）。
 * @property articlesPerRun - 1 回の実行で作ることを目指す記事の本数。
 * @property lastRunAt - 最後に起動した時刻（ISO 8601 UTC）。一度も起動していなければ `null`。
 * @property nextRunAt - 次に起動すべき時刻（ISO 8601 UTC）。無効なら `null`。
 * @property updatedAt - 設定を最後に保存した時刻（ISO 8601 UTC）。未保存なら `null`。
 */
export interface GenerationSchedule {
  enabled: boolean;
  frequency: ScheduleFrequency;
  runHour: number;
  runMinute: number;
  intervalHours: number;
  timeZone: string;
  articlesPerRun: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
  updatedAt: string | null;
}

/**
 * 1 回の実行で作る本数の既定値。
 *
 * 目標の「1 日 100 本」を、6 時間ごと（1 日 4 回）× 25 本で満たす想定。
 */
export const DEFAULT_ARTICLES_PER_RUN = 25;

/**
 * まだ一度も保存されていないときのスケジュール（画面の初期表示に使う）。
 *
 * **既定は無効**。設定を保存して初めて動き出す（デプロイしただけで大量生成が始まらないようにする）。
 */
export const DEFAULT_GENERATION_SCHEDULE: GenerationSchedule = {
  enabled: false,
  frequency: ScheduleFrequency.EveryNHours,
  runHour: 3,
  runMinute: 0,
  intervalHours: 6,
  timeZone: DEFAULT_SCHEDULE_TIME_ZONE,
  articlesPerRun: DEFAULT_ARTICLES_PER_RUN,
  lastRunAt: null,
  nextRunAt: null,
  updatedAt: null,
};
