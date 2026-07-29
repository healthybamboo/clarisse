import type { Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { GenerationSchedule } from "../../../application/schedule/generationSchedule.ts";
import type { generationSchedule } from "../schema/index.ts";

/** 編集元(MariaDB) `generation_schedule` の SELECT 行型。 */
export type GenerationScheduleRow = typeof generationSchedule.$inferSelect;

/**
 * 編集元(MariaDB) の `generation_schedule` 行 → application の {@link GenerationSchedule}
 * （T = GenerationSchedule）。
 *
 * 時刻は mysql2 の `dateStrings: true` により `YYYY-MM-DD HH:mm:ss`（UTC）で届くので、他の運用メタと
 * 同じ **ISO 8601 UTC・秒精度**へ揃える（判定に使う文字列の形を 1 つに保つ）。
 */
@injectable()
export class GenerationScheduleMapper implements Mapper<GenerationScheduleRow, GenerationSchedule> {
  /**
   * `generation_schedule` 行を {@link GenerationSchedule} へ写す。
   * @param row - `generation_schedule` の 1 行。
   * @returns 時刻を ISO 8601 UTC へ揃えた {@link GenerationSchedule}。
   */
  map(row: GenerationScheduleRow): GenerationSchedule {
    return {
      enabled: row.enabled,
      frequency: row.frequency,
      runHour: row.runHour,
      runMinute: row.runMinute,
      intervalHours: row.intervalHours,
      timeZone: row.timeZone,
      articlesPerRun: row.articlesPerRun,
      lastRunAt: row.lastRunAt === null ? null : this.toIso(row.lastRunAt),
      nextRunAt: row.nextRunAt === null ? null : this.toIso(row.nextRunAt),
      updatedAt: this.toIso(row.updatedAt),
    };
  }

  /**
   * MariaDB の `DATETIME` 文字列を ISO 8601 UTC・秒精度へ整える。
   * @param value - `YYYY-MM-DD HH:mm:ss`（小数秒が付くことがある）。
   * @returns `YYYY-MM-DDTHH:mm:ssZ` 形式の文字列。
   */
  private toIso(value: string): string {
    return `${value.slice(0, 19).replace(" ", "T")}Z`;
  }
}
