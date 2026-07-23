import { type Category, type DualMapper, type Issue, NodePosition } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { VTopicCardInsert } from "../schema/d1";

/**
 * ドメイン {@link Issue} ＋ {@link Category} → 派生ビュー行（T = `v_topic_card` 挿入行）。
 *
 * トップの記事カード用に、カテゴリ名/配色・原因/未来の代表確率・速報フラグを非正規化して焼き込む。
 * 代表確率は各位置づけ（CAUSE/FUTURE）ノードの confidence の最大値（無ければ `null`）。
 */
export class TopicCardMapper implements DualMapper<Issue, Category, VTopicCardInsert> {
  /**
   * Issue とカテゴリから `v_topic_card` 挿入行を作る。
   * @param issue - 対象の {@link Issue}。
   * @param category - Issue が参照する {@link Category}（公開済み）。
   * @returns `v_topic_card` の挿入行。
   */
  map(issue: Issue, category: Category): VTopicCardInsert {
    return {
      topicId: issue.id,
      slug: issue.slug.value,
      title: packI18n(issue.title),
      categoryId: category.id,
      categoryName: packI18n(category.name),
      categoryColorToken: category.colorToken,
      heroImageUrl: issue.heroImageUrl,
      leadCauseConfidence: this.leadConfidence(issue, NodePosition.Cause),
      leadFutureConfidence: this.leadConfidence(issue, NodePosition.Future),
      isBreaking: 0,
      publishedAt: issue.publishedAt,
    };
  }

  /**
   * 指定位置づけのノードの confidence 最大値を返す（代表確率）。
   * @param issue - 対象の {@link Issue}。
   * @param position - 集計する {@link NodePosition}。
   * @returns 最大 confidence（0–100）。該当ノードが無ければ `null`。
   */
  private leadConfidence(issue: Issue, position: NodePosition): number | null {
    const values = issue.causalMap.nodes
      .filter((n) => n.position === position)
      .map((n) => n.confidence.value);
    return values.length > 0 ? Math.max(...values) : null;
  }
}
