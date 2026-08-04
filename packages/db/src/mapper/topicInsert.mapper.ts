import type { Issue, Mapper } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { PTopicInsert } from "../schema/d1";

/**
 * ドメイン {@link Issue} → D1 挿入行（T = `p_topic` 挿入行）。
 *
 * 配信投影なので `status` は持たない（D1 は公開済みのみ）。`title`/`lead` は {@link packI18n} で
 * JSON 文字列に畳む。因果マップ・カテゴリ名などの非正規化は派生ビュー（`v_topic_card`）側で行う。
 */
export class TopicInsertMapper implements Mapper<Issue, PTopicInsert> {
  /**
   * ドメイン {@link Issue} を `p_topic` 挿入行へ写す。
   * @param issue - 変換元の {@link Issue}。
   * @returns `p_topic` の挿入行。
   */
  map(issue: Issue): PTopicInsert {
    return {
      id: issue.id,
      slug: issue.slug.value,
      categoryId: issue.categoryId,
      title: packI18n(issue.title),
      lead: packI18n(issue.lead),
      focalEventId: issue.focalEventId,
      heroImageUrl: issue.heroImageUrl,
      heroImageCreditOutlet: issue.heroImageCredit?.outlet ?? null,
      heroImageCreditUrl: issue.heroImageCredit?.url ?? null,
      heroImageProvenance: issue.heroImageProvenance,
      publishedAt: issue.publishedAt,
    };
  }
}
