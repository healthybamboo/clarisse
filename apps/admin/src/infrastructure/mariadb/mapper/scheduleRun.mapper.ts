import type { Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { ScheduleRun } from "../../../application/schedule/scheduleRun.ts";
import type { scheduleRuns } from "../schema/index.ts";

/** 編集元(MariaDB) `schedule_runs` の SELECT 行型。 */
export type ScheduleRunRow = typeof scheduleRuns.$inferSelect;

/**
 * 編集元(MariaDB) の `schedule_runs` 行 → application の {@link ScheduleRun}（T = ScheduleRun）。
 *
 * 時刻は他の運用メタと同じく **ISO 8601 UTC・秒精度**へ揃える（画面は JST へ直して出す）。
 */
@injectable()
export class ScheduleRunMapper implements Mapper<ScheduleRunRow, ScheduleRun> {
  /**
   * `schedule_runs` 行を {@link ScheduleRun} へ写す。
   * @param row - `schedule_runs` の行。
   * @returns 対応する {@link ScheduleRun}。
   */
  map(row: ScheduleRunRow): ScheduleRun {
    return {
      id: row.id,
      ranAt: `${row.ranAt.replace(" ", "T").slice(0, 19)}Z`,
      outcome: row.outcome,
      queuedCount: row.queuedCount,
      jobId: row.jobId,
      error: row.error,
    };
  }
}
