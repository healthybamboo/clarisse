import type { Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { GenerationJobItem } from "../../../application/jobs/generationJobItem.ts";
import type { generationJobItems } from "../schema/index.ts";

/** 編集元(MariaDB) `generation_job_items` の INSERT 行型。 */
export type NewGenerationJobItemRow = typeof generationJobItems.$inferInsert;

/**
 * application の {@link GenerationJobItem} → 編集元(MariaDB) の挿入行（T = 挿入行）。
 *
 * 逆向き（行 → DTO）は {@link import("./generationJobItem.mapper.ts").GenerationJobItemMapper}。
 */
@injectable()
export class GenerationJobItemRowMapper
  implements Mapper<GenerationJobItem, NewGenerationJobItemRow>
{
  /**
   * {@link GenerationJobItem} を挿入行へ写す。
   * @param item - 記録する成果物。
   * @returns `generation_job_items` の挿入行。
   */
  map(item: GenerationJobItem): NewGenerationJobItemRow {
    return {
      id: item.id,
      jobId: item.jobId,
      position: item.position,
      topic: item.topic,
      issueId: item.issueId,
      error: item.error,
      opinionGenerated: item.opinionGenerated,
      opinionStanceCount: item.opinionStanceCount,
      opinionError: item.opinionError,
      reviewScore: item.reviewScore,
      reviewVerdict: item.reviewVerdict,
      reviewNotes: item.reviewNotes,
      reviewChecks: item.reviewChecks === null ? null : JSON.stringify(item.reviewChecks),
      published: item.published,
    };
  }
}
