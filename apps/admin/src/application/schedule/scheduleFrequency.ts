// スケジュールの「間隔の決め方」。cron 式を人に書かせないための、選ぶだけの語彙。
// admin の運用概念であってドメイン（reader へ配信される概念）ではないので @clarisse/domain には置かない。

/**
 * 定期生成をいつ起こすかの決め方。
 *
 * - `Daily` … 毎日、指定した時刻（現地時間）に 1 回
 * - `EveryNHours` … 指定した時間ごと（現地の 0 時を基準にした等間隔）
 *
 * 値は永続化（`generation_schedule.frequency`）に載る安定した文字列。**増やすときはここに値を足し、
 * 次回実行時刻の算出（`scheduleTiming.ts`）に分岐を足す**。
 */
export enum ScheduleFrequency {
  Daily = "DAILY",
  EveryNHours = "EVERY_N_HOURS",
}

/**
 * 「N 時間ごと」で選べる間隔（時間）。
 *
 * 24 の約数だけを許す＝現地の 0 時を基準にした等間隔が日をまたいでもズレない
 * （例: 6 なら 0:00 / 6:00 / 12:00 / 18:00 が毎日同じ時刻に来る）。
 */
export const SCHEDULE_INTERVAL_HOURS: readonly number[] = [1, 2, 3, 4, 6, 8, 12];

/**
 * 実行時刻の「分」で選べる値。
 *
 * ティッカー（k8s CronJob）の間隔より細かい指定は意味を持たないので、15 分刻みに限る。
 */
export const SCHEDULE_MINUTES: readonly number[] = [0, 15, 30, 45];
