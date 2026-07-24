import {
  type CausalEdge,
  type CausalNode,
  type Issue,
  type Mapper,
  NodePosition,
  type Source,
} from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import { injectable } from "tsyringe";
import type { IssueRowSetInsert, NewCausalEdge, NewCausalNode } from "./issueRowSet.ts";

/**
 * ドメイン {@link Issue} → 編集元(MariaDB) の挿入行一式（T = {@link IssueRowSetInsert}）。
 *
 * 因果マップは Issue に 1:1 なので `causal_map.id = issue.id` とし、`focal_node_id` は position=FOCAL の
 * ノードから導出する。i18n は {@link packI18n} で JSON 文字列に畳む。DI で解決する（`@injectable`）。
 */
@injectable()
export class IssueRowSetMapper implements Mapper<Issue, IssueRowSetInsert> {
  /**
   * ドメイン {@link Issue} を挿入行一式へ写す。
   * @param issue - 変換元の {@link Issue}。
   * @returns 永続化用の {@link IssueRowSetInsert}。
   */
  map(issue: Issue): IssueRowSetInsert {
    const causalMapId = issue.id;
    return {
      issue: {
        id: issue.id,
        slug: issue.slug.value,
        categoryId: issue.categoryId,
        focalEventId: issue.focalEventId,
        title: packI18n(issue.title),
        lead: packI18n(issue.lead),
        publishStatus: issue.status,
        publishedAt: issue.publishedAt,
        heroImageUrl: issue.heroImageUrl,
      },
      causalMap: {
        id: causalMapId,
        topicId: issue.id,
        focalNodeId: this.focalNodeId(issue),
      },
      nodes: issue.causalMap.nodes.map((n) => this.toNodeRow(n, causalMapId)),
      edges: issue.causalMap.edges.map((e) => this.toEdgeRow(e, causalMapId)),
    };
  }

  /**
   * position=FOCAL のノード ID を返す。
   * @param issue - 対象の {@link Issue}。
   * @returns 焦点ノードの ID。
   * @throws {Error} 焦点ノードが存在しない場合（集約不変条件違反）。
   */
  private focalNodeId(issue: Issue): string {
    const focal = issue.causalMap.nodes.find((n) => n.position === NodePosition.Focal);
    if (!focal) {
      throw new Error(`issue ${issue.id} has no FOCAL node`);
    }
    return focal.id;
  }

  /**
   * {@link CausalNode} を挿入行へ写す（親マップ ID を FK 列に埋める）。
   * @param n - ノード。
   * @param causalMapId - 属する `causal_maps` の ID。
   * @returns `causal_nodes` の挿入行。
   */
  private toNodeRow(n: CausalNode, causalMapId: string): NewCausalNode {
    return {
      id: n.id,
      causalMapId,
      position: n.position,
      title: packI18n(n.title),
      description: packI18n(n.description),
      confidence: n.confidence.value,
      epistemicLabel: n.label,
      parentId: n.parentId,
      sortOrder: n.order,
      sources: this.packSources(n.sources),
    };
  }

  /**
   * 出典（{@link Source}）配列を `sources` 列の JSON へ畳む。
   * @param sources - 出典の配列。
   * @returns JSON 文字列。空配列なら `null`（列を持たせない）。
   */
  private packSources(sources: readonly Source[]): string | null {
    return sources.length > 0 ? JSON.stringify(sources) : null;
  }

  /**
   * {@link CausalEdge} を挿入行へ写す（親マップ ID を FK 列に埋める）。
   * @param e - エッジ。
   * @param causalMapId - 属する `causal_maps` の ID。
   * @returns `causal_edges` の挿入行。
   */
  private toEdgeRow(e: CausalEdge, causalMapId: string): NewCausalEdge {
    return {
      id: e.id,
      causalMapId,
      fromNodeId: e.fromNodeId,
      toNodeId: e.toNodeId,
      weight: e.weight.value,
    };
  }
}
