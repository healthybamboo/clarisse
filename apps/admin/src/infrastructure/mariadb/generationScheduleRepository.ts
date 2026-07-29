import { eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { GenerationScheduleRepository } from "../../application/ports/generationScheduleRepository.ts";
import type { GenerationSchedule } from "../../application/schedule/generationSchedule.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { GenerationScheduleMapper } from "./mapper/generationSchedule.mapper.ts";
import type { GenerationScheduleRowMapper } from "./mapper/generationScheduleRow.mapper.ts";
import { generationSchedule } from "./schema/index.ts";

/** 設定は 1 行だけ持つので固定キーで upsert する。 */
const ROW_ID = "default";

/**
 * 定期生成スケジュール保管の MariaDB 実装（{@link GenerationScheduleRepository}）。
 *
 * 設定は固定キーの 1 行だけ。`save` は主キー衝突で更新に落ちる upsert なので、初回保存も
 * 実行実績の前進（前回・次回の書き換え）も同じ 1 メソッドで書ける。行↔DTO の変換は Mapper に
 * 委ね、ここは問い合わせだけを持つ。
 */
@injectable()
export class MariaDbGenerationScheduleRepository implements GenerationScheduleRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.GENERATION_SCHEDULE_MAPPER)
    private readonly toSchedule: GenerationScheduleMapper,
    @inject(TOKENS.GENERATION_SCHEDULE_ROW_MAPPER)
    private readonly toRow: GenerationScheduleRowMapper,
  ) {}

  /**
   * 保存済みのスケジュール設定を読む。
   * @returns 保存済みの設定。まだ一度も保存していなければ `null`。
   */
  async load(): Promise<GenerationSchedule | null> {
    const [row] = await this.db
      .select()
      .from(generationSchedule)
      .where(eq(generationSchedule.id, ROW_ID));
    return row ? this.toSchedule.map(row) : null;
  }

  /**
   * スケジュール設定を丸ごと保存する（無ければ挿入・あれば更新）。
   * @param schedule - 保存する設定。
   */
  async save(schedule: GenerationSchedule): Promise<void> {
    const values = this.toRow.map(schedule);
    await this.db
      .insert(generationSchedule)
      .values({ id: ROW_ID, ...values })
      .onDuplicateKeyUpdate({ set: values });
  }
}
