import type { Mapper } from "@clarisse/domain";
import type { InferInsertModel } from "drizzle-orm";
import { injectable } from "tsyringe";
import type { GenerationJob } from "../../../application/jobs/generationJob.ts";
import type { generationJobs } from "../schema/index.ts";

/** 編集元(MariaDB) `generation_jobs` の INSERT 行型。 */
export type GenerationJobInsert = InferInsertModel<typeof generationJobs>;

/**
 * application の {@link GenerationJob} → 編集元(MariaDB) `generation_jobs` 挿入行（T = 挿入行）。
 *
 * 時刻は ISO 8601 UTC で受け取り、MariaDB の `DATETIME` リテラル（`YYYY-MM-DD HH:mm:ss`）へ戻す
 * ——`created_at` も**アプリ側の {@link import("../../../application/ports/clock.ts").Clock} が採った
 * 時刻**を書く（DB の `DEFAULT CURRENT_TIMESTAMP` に任せるとテストで固定できないため）。
 */
@injectable()
export class GenerationJobRowMapper implements Mapper<GenerationJob, GenerationJobInsert> {
  /**
   * {@link GenerationJob} を `generation_jobs` の挿入行へ写す。
   * @param job - 変換元のジョブ。
   * @returns `generation_jobs` の挿入行。
   */
  map(job: GenerationJob): GenerationJobInsert {
    return {
      id: job.id,
      kind: job.kind,
      state: job.state,
      label: job.label,
      params: job.params,
      totalCount: job.total,
      doneCount: job.done,
      summary: job.summary,
      error: job.error,
      createdAt: this.toDbDateTime(job.createdAt),
      startedAt: job.startedAt === null ? null : this.toDbDateTime(job.startedAt),
      finishedAt: job.finishedAt === null ? null : this.toDbDateTime(job.finishedAt),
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
