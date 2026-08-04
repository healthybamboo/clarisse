import type { Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { GenerationJobItem } from "../../../application/jobs/generationJobItem.ts";
import { StoredReviewChecksSchema } from "../../../application/review/articleReview.schema.ts";
import type { ReviewCheck } from "../../../application/review/articleReview.ts";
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
      reviewChecks: this.toChecks(row.reviewChecks),
      published: row.published,
    };
  }

  /**
   * 保存した JSON 文字列を機械チェックの内訳へ戻す。
   *
   * **壊れた/古い記録で画面を落とさない。** 内訳は運用の参考情報であって、これが読めないことは
   * ジョブの記録そのものを失う理由にならないので、解釈できなければ「内訳なし」として扱う。
   * @param raw - `review_checks` 列の値（未審査なら `null`）。
   * @returns 内訳の配列。列が空・JSON として壊れている・形が合わないなら `null`。
   */
  private toChecks(raw: string | null): ReviewCheck[] | null {
    if (raw === null || raw.trim().length === 0) return null;
    try {
      const parsed = StoredReviewChecksSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }
}
