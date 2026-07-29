import { boolean, int, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import type { ScheduleFrequency } from "../../../application/schedule/scheduleFrequency.ts";

/**
 * 編集元(MariaDB): 定期生成のスケジュール設定。ドメインではなく admin の運用設定
 * （D1 へは写さない）。対応 DTO:
 * {@link import("../../../application/schedule/generationSchedule.ts").GenerationSchedule}。
 *
 * 設定は 1 行だけ持つ（`id` は固定キー）。**cron 式は持たない**——「毎日 3:00」「6 時間ごと」の
 * ような選択を `frequency` / `run_hour` / `run_minute` / `interval_hours` / `time_zone` で表し、
 * そこから導いた次回実行時刻を `next_run_at` に畳む。ティッカー（k8s CronJob）は短い間隔で
 * admin を叩くだけで、起動するかどうかはこの行と `last_run_at` から判定する。
 *
 * 時刻は他テーブルと同じく `timestamp`（`dateStrings: true` なので読み出しは
 * `YYYY-MM-DD HH:mm:ss` の文字列・UTC）。「まだ無い」は `NULL` で表す。
 */
export const generationSchedule = mysqlTable("generation_schedule", {
  id: varchar("id", { length: 16 }).primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
  frequency: varchar("frequency", { length: 32 }).$type<ScheduleFrequency>().notNull(),
  runHour: int("run_hour").notNull().default(3),
  runMinute: int("run_minute").notNull().default(0),
  intervalHours: int("interval_hours").notNull().default(6),
  timeZone: varchar("time_zone", { length: 64 }).notNull().default("UTC"),
  articlesPerRun: int("articles_per_run").notNull().default(25),
  lastRunAt: timestamp("last_run_at", { mode: "string" }),
  nextRunAt: timestamp("next_run_at", { mode: "string" }),
  updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().onUpdateNow().notNull(),
});
