import type { DualMapper, Issue } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { injectable } from "tsyringe";
import type { issues } from "../schema/index.ts";

/** `issues` の SELECT 行型（スキーマから派生）。 */
export type IssueRow = InferSelectModel<typeof issues>;
/** `issues` の INSERT 行型（スキーマから派生）。 */
export type NewIssueRow = InferInsertModel<typeof issues>;

/**
 * ドメイン {@link Issue} ＋ 焦点事象 ID → 編集元(MariaDB) の `issues` 挿入行（T = 挿入行）。
 *
 * 因果グラフ（事象・リンク）は別テーブルに写すので、ここはトピックの体裁だけを写す。焦点事象 ID は
 * 因果マップの焦点ノードから決まる値を第 2 ソースで受ける（{@link DualMapper}）。
 */
@injectable()
export class IssueRowMapper implements DualMapper<Issue, string, NewIssueRow> {
  /**
   * ドメイン {@link Issue} を `issues` 挿入行へ写す。
   * @param issue - 変換元の {@link Issue}。
   * @param focalEventId - 焦点に据える事象の ID（因果マップの FOCAL ノード由来）。
   * @returns `issues` の挿入行。
   */
  map(issue: Issue, focalEventId: string): NewIssueRow {
    return {
      id: issue.id,
      slug: issue.slug.value,
      categoryId: issue.categoryId,
      focalEventId,
      title: packI18n(issue.title),
      lead: packI18n(issue.lead),
      publishStatus: issue.status,
      publishedAt: issue.publishedAt,
      heroImageUrl: issue.heroImageUrl,
      heroImageCreditOutlet: issue.heroImageCredit?.outlet ?? null,
      heroImageCreditUrl: issue.heroImageCredit?.url ?? null,
      heroImageProvenance: issue.heroImageProvenance,
    };
  }
}
