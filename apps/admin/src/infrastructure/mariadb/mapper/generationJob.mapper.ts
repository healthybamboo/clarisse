import type { Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { GenerationJob } from "../../../application/jobs/generationJob.ts";
import type { generationJobs } from "../schema/index.ts";

/** 編集元(MariaDB) `generation_jobs` の SELECT 行型。 */
export type GenerationJobRow = typeof generationJobs.$inferSelect;

/**
 * 編集元(MariaDB) の `generation_jobs` 行 → application の {@link GenerationJob}（T = GenerationJob）。
 *
 * 時刻は mysql2 の `dateStrings: true` により `YYYY-MM-DD HH:mm:ss`（UTC）で届くので、他の運用メタと
 * 同じ **ISO 8601 UTC・秒精度**へ揃える（画面と通知で同じ形の文字列だけを扱えるようにする）。
 * `params` は JSON 文字列のまま渡す（形の確定は実行側が zod で行う）。
 */
@injectable()
export class GenerationJobMapper implements Mapper<GenerationJobRow, GenerationJob> {
  /**
   * `generation_jobs` 行を {@link GenerationJob} へ写す。
   * @param row - `generation_jobs` の行。
   * @returns 時刻を ISO 8601 UTC へ揃えた {@link GenerationJob}。
   */
  map(row: GenerationJobRow): GenerationJob {
    return {
      id: row.id,
      kind: row.kind,
      state: row.state,
      label: row.label,
      params: row.params,
      total: row.totalCount,
      done: row.doneCount,
      summary: row.summary,
      error: row.error,
      createdAt: this.toIso(row.createdAt),
      startedAt: row.startedAt === null ? null : this.toIso(row.startedAt),
      finishedAt: row.finishedAt === null ? null : this.toIso(row.finishedAt),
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
