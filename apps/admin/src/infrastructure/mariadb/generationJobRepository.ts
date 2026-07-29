import { asc, desc, eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { GenerationJob } from "../../application/jobs/generationJob.ts";
import type { GenerationJobItem } from "../../application/jobs/generationJobItem.ts";
import type { GenerationJobState } from "../../application/jobs/generationJobState.ts";
import type { GenerationJobRepository } from "../../application/ports/generationJobRepository.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { GenerationJobMapper } from "./mapper/generationJob.mapper.ts";
import type { GenerationJobItemMapper } from "./mapper/generationJobItem.mapper.ts";
import type { GenerationJobItemRowMapper } from "./mapper/generationJobItemRow.mapper.ts";
import type { GenerationJobRowMapper } from "./mapper/generationJobRow.mapper.ts";
import { generationJobItems, generationJobs } from "./schema/index.ts";

/**
 * 生成ジョブ保管の MariaDB 実装（{@link GenerationJobRepository}）。
 *
 * 1 ジョブ = 1 行。`save` は主キー衝突で更新に落ちる upsert なので、投入も進捗更新も状態遷移も
 * 同じ 1 メソッドで書ける（呼び出し側は「いまのジョブの姿」を丸ごと渡すだけでよい）。
 * 行↔DTO の変換は Mapper に委ね、ここは問い合わせだけを持つ。
 */
@injectable()
export class MariaDbGenerationJobRepository implements GenerationJobRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.GENERATION_JOB_MAPPER) private readonly toJob: GenerationJobMapper,
    @inject(TOKENS.GENERATION_JOB_ROW_MAPPER) private readonly toRow: GenerationJobRowMapper,
    @inject(TOKENS.GENERATION_JOB_ITEM_MAPPER) private readonly toItem: GenerationJobItemMapper,
    @inject(TOKENS.GENERATION_JOB_ITEM_ROW_MAPPER)
    private readonly toItemRow: GenerationJobItemRowMapper,
  ) {}

  /**
   * ジョブを丸ごと保存する（無ければ挿入・あれば更新）。
   * @param job - 保存する {@link GenerationJob}。
   */
  async save(job: GenerationJob): Promise<void> {
    const row = this.toRow.map(job);
    await this.db
      .insert(generationJobs)
      .values(row)
      .onDuplicateKeyUpdate({
        set: {
          state: row.state,
          label: row.label,
          params: row.params,
          totalCount: row.totalCount,
          doneCount: row.doneCount,
          summary: row.summary,
          error: row.error,
          startedAt: row.startedAt,
          finishedAt: row.finishedAt,
        },
      });
  }

  /**
   * ID でジョブを 1 件取る。
   * @param id - ジョブ ID。
   * @returns 該当ジョブ。無ければ `null`。
   */
  async findById(id: string): Promise<GenerationJob | null> {
    const [row] = await this.db.select().from(generationJobs).where(eq(generationJobs.id, id));
    return row ? this.toJob.map(row) : null;
  }

  /**
   * 新しい順にジョブを取る（一覧画面用）。
   * @param limit - 最大件数。
   * @returns 作成時刻の降順に並んだジョブ。1 件も無ければ空配列。
   */
  async findRecent(limit: number): Promise<GenerationJob[]> {
    const rows = await this.db
      .select()
      .from(generationJobs)
      .orderBy(desc(generationJobs.createdAt))
      .limit(limit);
    return rows.map((row) => this.toJob.map(row));
  }

  /**
   * 指定した状態のジョブを作成時刻の昇順で取る（起動時の拾い直しに使う）。
   * @param state - 絞り込む状態。
   * @returns 該当ジョブ（投入順）。1 件も無ければ空配列。
   */
  async findByState(state: GenerationJobState): Promise<GenerationJob[]> {
    const rows = await this.db
      .select()
      .from(generationJobs)
      .where(eq(generationJobs.state, state))
      .orderBy(asc(generationJobs.createdAt));
    return rows.map((row) => this.toJob.map(row));
  }

  /**
   * ジョブの成果物をまとめて記録する（そのジョブの既存の記録は置き換える）。
   * @param jobId - 対象のジョブ ID。
   * @param items - 記録する成果物。空配列なら既存の記録を消すだけ。
   */
  async saveItems(jobId: string, items: readonly GenerationJobItem[]): Promise<void> {
    // 消してから入れ直す。取り残しの拾い直しで同じジョブが再実行されても記録が二重にならない。
    await this.db.delete(generationJobItems).where(eq(generationJobItems.jobId, jobId));
    if (items.length === 0) return;
    await this.db.insert(generationJobItems).values(items.map((item) => this.toItemRow.map(item)));
  }

  /**
   * ジョブの成果物を処理順に取る。
   * @param jobId - 対象のジョブ ID。
   * @returns `position` の昇順に並んだ成果物。1 件も無ければ空配列。
   */
  async findItems(jobId: string): Promise<GenerationJobItem[]> {
    const rows = await this.db
      .select()
      .from(generationJobItems)
      .where(eq(generationJobItems.jobId, jobId))
      .orderBy(asc(generationJobItems.position));
    return rows.map((row) => this.toItem.map(row));
  }
}
