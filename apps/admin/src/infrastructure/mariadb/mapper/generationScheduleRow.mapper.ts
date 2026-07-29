import type { Mapper } from "@clarisse/domain";
import type { InferInsertModel } from "drizzle-orm";
import { injectable } from "tsyringe";
import type { GenerationSchedule } from "../../../application/schedule/generationSchedule.ts";
import type { generationSchedule } from "../schema/index.ts";

/** 編集元(MariaDB) `generation_schedule` の INSERT 行型。 */
export type GenerationScheduleInsert = InferInsertModel<typeof generationSchedule>;

/**
 * application の {@link GenerationSchedule} → 編集元(MariaDB) `generation_schedule` 挿入行
 * （T = 挿入行）。
 *
 * 時刻は ISO 8601 UTC で受け取り、MariaDB の `DATETIME` リテラル（`YYYY-MM-DD HH:mm:ss`）へ戻す。
 * `id` は設定 1 行ぶんの固定キーなので**この写像では作らない**（固定キーを知るのは Repository）。
 * `updated_at` も DB 側（`ON UPDATE CURRENT_TIMESTAMP`）に任せて写さない。
 */
@injectable()
export class GenerationScheduleRowMapper
  implements Mapper<GenerationSchedule, Omit<GenerationScheduleInsert, "id">>
{
  /**
   * {@link GenerationSchedule} を `generation_schedule` の挿入行（`id` 以外）へ写す。
   * @param schedule - 変換元の設定。
   * @returns `generation_schedule` の挿入値。
   */
  map(schedule: GenerationSchedule): Omit<GenerationScheduleInsert, "id"> {
    return {
      enabled: schedule.enabled,
      frequency: schedule.frequency,
      runHour: schedule.runHour,
      runMinute: schedule.runMinute,
      intervalHours: schedule.intervalHours,
      timeZone: schedule.timeZone,
      articlesPerRun: schedule.articlesPerRun,
      lastRunAt: schedule.lastRunAt === null ? null : this.toDbDateTime(schedule.lastRunAt),
      nextRunAt: schedule.nextRunAt === null ? null : this.toDbDateTime(schedule.nextRunAt),
    };
  }

  /**
   * ISO 8601 UTC を MariaDB の `DATETIME` リテラルへ整える。
   * @param iso - ISO 8601 UTC の時刻。
   * @returns `YYYY-MM-DD HH:mm:ss` 形式の文字列。
   */
  private toDbDateTime(iso: string): string {
    return iso.slice(0, 19).replace("T", " ");
  }
}
