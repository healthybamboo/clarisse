import { type EventBranch, EventDirection, type Mapper } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { VTopicCardInsert } from "../schema/d1";
import type { TopicCardSource } from "./topicCard.source";

/**
 * トピック（Issue）＋ Category ＋ 焦点近傍グラフ → 派生ビュー行（T = `v_topic_card` 挿入行）。
 *
 * トップの記事カード用に、カテゴリ名/配色・原因/未来の代表確率・速報フラグを非正規化して焼き込む。
 * 代表確率は焦点から原因側/未来側へたどった事象の confidence の最大値（無ければ `null`）。
 * 「原因か未来か」は事象の属性ではなく焦点からの向きなので、{@link EventGraph.branches} で導く。
 */
export class TopicCardMapper implements Mapper<TopicCardSource, VTopicCardInsert> {
  /**
   * トピック・カテゴリ・焦点近傍グラフから `v_topic_card` 挿入行を作る。
   * @param source - Issue・Category・焦点近傍グラフをまとめた入力（{@link TopicCardSource}）。
   * @returns `v_topic_card` の挿入行。
   */
  map(source: TopicCardSource): VTopicCardInsert {
    const { issue, category } = source;
    return {
      topicId: issue.id,
      slug: issue.slug.value,
      title: packI18n(issue.title),
      categoryId: category.id,
      categoryName: packI18n(category.name),
      categoryColorToken: category.colorToken,
      heroImageUrl: issue.heroImageUrl,
      heroImageProvenance: issue.heroImageProvenance,
      leadCauseConfidence: this.leadConfidence(source, EventDirection.Cause),
      leadFutureConfidence: this.leadConfidence(source, EventDirection.Future),
      isBreaking: 0,
      publishedAt: issue.publishedAt,
    };
  }

  /**
   * 焦点から指定方向へたどった事象の confidence 最大値を返す（代表確率）。
   * @param source - 入力（焦点は {@link Issue.focalEventId}、グラフは近傍）。
   * @param direction - たどる向き（{@link EventDirection}）。
   * @returns 最大 confidence（0–100）。焦点が無い・その向きに事象が無ければ `null`。
   */
  private leadConfidence(source: TopicCardSource, direction: EventDirection): number | null {
    const { issue, graph } = source;
    if (issue.focalEventId === null) return null;
    // 焦点を含む近傍なので、深さ上限は事象数（DAG なのでこれ以上は伸びない）で十分。
    const branches = graph.branches(issue.focalEventId, direction, graph.events.length);
    const values: number[] = [];
    const collect = (nodes: readonly EventBranch[]): void => {
      for (const branch of nodes) {
        values.push(branch.event.confidence.value);
        collect(branch.children);
      }
    };
    collect(branches);
    return values.length > 0 ? Math.max(...values) : null;
  }
}
