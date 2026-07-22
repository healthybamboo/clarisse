import {
  buildDeleteWhere,
  buildSetColumnWhere,
  buildUpsert,
  type CategoryInsertMapper,
  type CausalEdgeInsertMapper,
  type CausalNodeInsertMapper,
  type SqlStatement,
  schema,
  type TopicCardMapper,
  type TopicInsertMapper,
} from "@clarisse/db";
import type { Category, Issue } from "@clarisse/domain";
import { NodePosition } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../di/tokens.ts";

const { pCategory, pTopic, pCausalMap, pCausalNode, pCausalEdge, vTopicCard } = schema;

/**
 * Issue 集約 ＋ Category → D1 反映の {@link SqlStatement} 列を組み立てる（純粋・冪等）。
 *
 * コア部分集合 `p_*` と派生ビュー `v_topic_card` を写す。子（node/edge）は「全 DELETE → 再 INSERT」で
 * 冪等にし、親を子より先に並べて自己参照 FK を満たす。行↔挿入行の変換は @clarisse/db のマッパー（DI で解決）
 * に委ね、ここは組み立てと順序付けのみを担う。意見マップ/記事の投影は後続（MVP 対象外）。
 */
@injectable()
export class IssueProjector {
  constructor(
    @inject(TOKENS.CATEGORY_INSERT_MAPPER) private readonly categoryMapper: CategoryInsertMapper,
    @inject(TOKENS.TOPIC_INSERT_MAPPER) private readonly topicMapper: TopicInsertMapper,
    @inject(TOKENS.CAUSAL_NODE_INSERT_MAPPER) private readonly nodeMapper: CausalNodeInsertMapper,
    @inject(TOKENS.CAUSAL_EDGE_INSERT_MAPPER) private readonly edgeMapper: CausalEdgeInsertMapper,
    @inject(TOKENS.TOPIC_CARD_MAPPER) private readonly cardMapper: TopicCardMapper,
  ) {}

  /**
   * publish 用の SQL 文列を作る（依存順）。
   * @param issue - 公開する {@link Issue}。
   * @param category - 参照する公開済み {@link Category}。
   * @returns 反映する {@link SqlStatement} の列。
   */
  publishStatements(issue: Issue, category: Category): SqlStatement[] {
    const causalMapId = issue.id;
    const nodes = this.orderByParent(issue);
    return [
      // 子を全消し（冪等・削除ノードの掃除）。ノードは parent_id が自己参照 FK なので、
      // 消す前に参照を外す（SQLite の FK 検査は即時。親行が子行より先に消えると失敗する）。
      buildDeleteWhere(pCausalEdge, pCausalEdge.causalMapId, causalMapId),
      buildSetColumnWhere(
        pCausalNode,
        pCausalNode.parentId,
        null,
        pCausalNode.causalMapId,
        causalMapId,
      ),
      buildDeleteWhere(pCausalNode, pCausalNode.causalMapId, causalMapId),
      // 参照先マスタ → トピック → マップ → ノード（親先）→ エッジ → 派生ビュー
      buildUpsert(pCategory, this.categoryMapper.map(category)),
      buildUpsert(pTopic, this.topicMapper.map(issue)),
      buildUpsert(pCausalMap, {
        id: causalMapId,
        topicId: issue.id,
        focalNodeId: this.focalNodeId(issue),
      }),
      ...nodes.map((n) => buildUpsert(pCausalNode, this.nodeMapper.map(n, causalMapId))),
      ...issue.causalMap.edges.map((e) =>
        buildUpsert(pCausalEdge, this.edgeMapper.map(e, causalMapId)),
      ),
      buildUpsert(vTopicCard, this.cardMapper.map(issue, category)),
    ];
  }

  /**
   * unpublish 用の SQL 文列を作る（因果マップ・派生ビューごと除去。共有マスタは残す）。
   * @param issueId - 取り下げる Issue の ID。
   * @returns 削除の {@link SqlStatement} 列。
   */
  unpublishStatements(issueId: string): SqlStatement[] {
    return [
      buildDeleteWhere(vTopicCard, vTopicCard.topicId, issueId),
      buildDeleteWhere(pCausalEdge, pCausalEdge.causalMapId, issueId),
      // publish と同様、自己参照 FK を外してからノードを消す。
      buildSetColumnWhere(
        pCausalNode,
        pCausalNode.parentId,
        null,
        pCausalNode.causalMapId,
        issueId,
      ),
      buildDeleteWhere(pCausalNode, pCausalNode.causalMapId, issueId),
      buildDeleteWhere(pCausalMap, pCausalMap.topicId, issueId),
      buildDeleteWhere(pTopic, pTopic.id, issueId),
    ];
  }

  /**
   * position=FOCAL のノード ID を返す。
   * @param issue - 対象の {@link Issue}。
   * @returns 焦点ノードの ID。
   * @throws {Error} 焦点ノードが無い場合（集約不変条件違反）。
   */
  private focalNodeId(issue: Issue): string {
    const focal = issue.causalMap.nodes.find((n) => n.position === NodePosition.Focal);
    if (!focal) {
      throw new Error(`issue ${issue.id} has no FOCAL node`);
    }
    return focal.id;
  }

  /**
   * 自己参照 FK（parent_id）を満たすよう親を子より先に並べる。
   * @param issue - 対象の {@link Issue}。
   * @returns 親が子より前に来るノード配列。
   */
  private orderByParent(issue: Issue): Issue["causalMap"]["nodes"][number][] {
    const nodes = issue.causalMap.nodes;
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const placed = new Set<string>();
    const ordered: (typeof nodes)[number][] = [];
    const place = (node: (typeof nodes)[number]): void => {
      if (placed.has(node.id)) return;
      const parent = node.parentId ? byId.get(node.parentId) : undefined;
      if (parent) place(parent);
      placed.add(node.id);
      ordered.push(node);
    };
    for (const node of nodes) place(node);
    return ordered;
  }
}
