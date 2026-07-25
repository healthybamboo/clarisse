import {
  buildDeleteWhere,
  buildUpsert,
  type CategoryInsertMapper,
  type SqlStatement,
  schema,
  type TopicCardMapper,
  type TopicInsertMapper,
} from "@clarisse/db";
import type { Category, EventGraph, Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../di/tokens.ts";

const { pCategory, pTopic, vTopicCard } = schema;

/**
 * Issue 集約（トピックの体裁）＋ Category → D1 反映の {@link SqlStatement} 列を組み立てる（純粋・冪等）。
 *
 * トピック本体（`p_topic`。焦点事象への参照を含む）と、トップ用の派生ビュー `v_topic_card` を写す。
 * **因果グラフ（事象・リンク・展開済みの枝）は所有物ではないので別途 {@link EventGraphProjector} が写す**
 * （設計: design/EVENT_GRAPH.md）。行↔挿入行の変換は @clarisse/db のマッパー（DI で解決）に委ね、
 * ここは組み立てと順序付けのみを担う。
 */
@injectable()
export class IssueProjector {
  constructor(
    @inject(TOKENS.CATEGORY_INSERT_MAPPER) private readonly categoryMapper: CategoryInsertMapper,
    @inject(TOKENS.TOPIC_INSERT_MAPPER) private readonly topicMapper: TopicInsertMapper,
    @inject(TOKENS.TOPIC_CARD_MAPPER) private readonly cardMapper: TopicCardMapper,
  ) {}

  /**
   * publish 用の SQL 文列を作る（依存順）。
   * @param issue - 公開する {@link Issue}。
   * @param category - 参照する公開済み {@link Category}。
   * @param graph - 焦点近傍の {@link EventGraph}（トップカードの代表確率の導出に使う）。
   * @returns 反映する {@link SqlStatement} の列。
   */
  publishStatements(issue: Issue, category: Category, graph: EventGraph): SqlStatement[] {
    return [
      // 参照先マスタ → トピック → 派生ビュー
      buildUpsert(pCategory, this.categoryMapper.map(category)),
      buildUpsert(pTopic, this.topicMapper.map(issue)),
      buildUpsert(vTopicCard, this.cardMapper.map({ issue, category, graph })),
    ];
  }

  /**
   * unpublish 用の SQL 文列を作る（トピック・派生ビューを除去。共有マスタは残す）。
   * @param issueId - 取り下げる Issue の ID。
   * @returns 削除の {@link SqlStatement} 列。
   */
  unpublishStatements(issueId: string): SqlStatement[] {
    return [
      buildDeleteWhere(vTopicCard, vTopicCard.topicId, issueId),
      buildDeleteWhere(pTopic, pTopic.id, issueId),
    ];
  }
}
