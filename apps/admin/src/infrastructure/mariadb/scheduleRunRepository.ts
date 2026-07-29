import { desc, sql } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { ScheduleRunRepository } from "../../application/ports/scheduleRunRepository.ts";
import type { ScheduleRun } from "../../application/schedule/scheduleRun.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { ScheduleRunMapper } from "./mapper/scheduleRun.mapper.ts";
import { scheduleRuns } from "./schema/index.ts";

/**
 * 定期実行の記録の MariaDB 実装（{@link ScheduleRunRepository}）。
 *
 * 追記だけで更新しない（起きたことの履歴なので書き換えない）。読み出しは必ず件数を絞る。
 */
@injectable()
export class MariaDbScheduleRunRepository implements ScheduleRunRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.SCHEDULE_RUN_MAPPER) private readonly toRun: ScheduleRunMapper,
  ) {}

  /**
   * 1 回ぶんの記録を残す。
   * @param run - 残す記録。
   */
  async record(run: ScheduleRun): Promise<void> {
    await this.db.insert(scheduleRuns).values({
      id: run.id,
      ranAt: run.ranAt.replace("T", " ").replace("Z", ""),
      outcome: run.outcome,
      queuedCount: run.queuedCount,
      jobId: run.jobId,
      error: run.error,
    });
  }

  /**
   * 新しい順に記録を取る。
   * @param limit - 最大件数。
   * @param offset - 読み飛ばす件数。
   * @returns 起動時刻の降順に並んだ記録。
   */
  async findRecent(limit: number, offset: number): Promise<ScheduleRun[]> {
    const rows = await this.db
      .select()
      .from(scheduleRuns)
      .orderBy(desc(scheduleRuns.ranAt))
      .limit(limit)
      .offset(offset);
    return rows.map((row) => this.toRun.map(row));
  }

  /**
   * 記録の総数を数える。
   * @returns 記録の総数。
   */
  async count(): Promise<number> {
    const [row] = await this.db.select({ total: sql<number>`count(*)` }).from(scheduleRuns);
    return Number(row?.total ?? 0);
  }
}
