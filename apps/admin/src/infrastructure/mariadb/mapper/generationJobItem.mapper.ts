import type { Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { GenerationJobItem } from "../../../application/jobs/generationJobItem.ts";
import type { generationJobItems } from "../schema/index.ts";

/** 編集元(MariaDB) `generation_job_items` の SELECT 行型。 */
export type GenerationJobItemRow = typeof generationJobItems.$inferSelect;

/**
 * 編集元(MariaDB) の `generation_job_items` 行 → application の {@link GenerationJobItem}
 * （T = GenerationJobItem）。
 *
 * この表は時刻も i18n も持たない運用記録なので、写像は列と項目の対応づけだけ。それでも Mapper を
 * 挟むのは、行の形（列の増減）が application の DTO へそのまま漏れないようにするため。
 */
@injectable()
export class GenerationJobItemMapper implements Mapper<GenerationJobItemRow, GenerationJobItem> {
  /**
   * `generation_job_items` 行を {@link GenerationJobItem} へ写す。
   * @param row - `generation_job_items` の行。
   * @returns 対応する {@link GenerationJobItem}。
   */
  map(row: GenerationJobItemRow): GenerationJobItem {
    return {
      id: row.id,
      jobId: row.jobId,
      position: row.position,
      topic: row.topic,
      issueId: row.issueId,
      error: row.error,
      opinionGenerated: row.opinionGenerated,
      opinionStanceCount: row.opinionStanceCount,
      opinionError: row.opinionError,
      reviewScore: row.reviewScore,
      reviewVerdict: row.reviewVerdict,
      reviewNotes: row.reviewNotes,
      published: row.published,
    };
  }
}
