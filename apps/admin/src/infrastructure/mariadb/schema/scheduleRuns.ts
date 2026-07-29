import { index, int, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import type { ScheduleTickOutcome } from "../../../application/usecases/schedule/tickGenerationSchedule.ts";

/**
 * 編集元(MariaDB): 定期実行 1 回ぶんの記録。admin の運用データ（D1 へは写さない）。
 * 対応 DTO: {@link import("../../../application/schedule/scheduleRun.ts").ScheduleRun}。
 *
 * **起動したのにジョブが無い**（トレンドが拾えなかった・失敗した）回を説明するための表。
 * `job_id` は外部キーにしない——ジョブを消しても実行の履歴は残す。
 */
export const scheduleRuns = mysqlTable(
  "schedule_runs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    ranAt: timestamp("ran_at", { mode: "string" }).defaultNow().notNull(),
    outcome: varchar("outcome", { length: 32 }).$type<ScheduleTickOutcome>().notNull(),
    queuedCount: int("queued_count").notNull().default(0),
    jobId: varchar("job_id", { length: 36 }),
    error: text("error"),
  },
  (t) => [index("ix_schedule_runs_ran_at").on(t.ranAt)],
);
