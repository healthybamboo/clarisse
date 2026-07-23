import {
  CausalEdge,
  CausalMap,
  CausalNode,
  Confidence,
  Issue,
  type Mapper,
  Slug,
  Weight,
} from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import { injectable } from "tsyringe";
import type { CausalEdgeRow, CausalNodeRow, IssueRowSet } from "./issueRowSet.ts";

const EMPTY = { en: "", ja: "" };

/**
 * 編集元(MariaDB) の行セット → ドメイン {@link Issue}（T = Issue）。
 *
 * 集約は複数テーブルに跨るため入力を {@link IssueRowSet} にまとめて写す。i18n は text(JSON) を
 * {@link parseI18n} で展開し、`confidence`/`weight` は VO に包む。DI で解決する（`@injectable`）。
 */
@injectable()
export class IssueMapper implements Mapper<IssueRowSet, Issue> {
  /**
   * 行セットをドメイン {@link Issue} へ写す。
   * @param rows - 1 集約分の行セット。
   * @returns 復元した {@link Issue}。
   */
  map(rows: IssueRowSet): Issue {
    return new Issue({
      id: rows.issue.id,
      slug: new Slug(rows.issue.slug),
      categoryId: rows.issue.categoryId,
      title: parseI18n(rows.issue.title) ?? EMPTY,
      lead: parseI18n(rows.issue.lead) ?? EMPTY,
      status: rows.issue.publishStatus,
      publishedAt: rows.issue.publishedAt,
      heroImageUrl: rows.issue.heroImageUrl,
      causalMap: new CausalMap({
        nodes: rows.nodes.map((n) => this.toNode(n)),
        edges: rows.edges.map((e) => this.toEdge(e)),
      }),
    });
  }

  /**
   * `causal_nodes` 行を {@link CausalNode} へ写す。
   * @param n - ノード行。
   * @returns 復元した {@link CausalNode}。
   */
  private toNode(n: CausalNodeRow): CausalNode {
    return new CausalNode({
      id: n.id,
      position: n.position,
      title: parseI18n(n.title) ?? EMPTY,
      description: parseI18n(n.description) ?? EMPTY,
      confidence: new Confidence(n.confidence),
      label: n.epistemicLabel,
      parentId: n.parentId,
      order: n.sortOrder,
    });
  }

  /**
   * `causal_edges` 行を {@link CausalEdge} へ写す。
   * @param e - エッジ行。
   * @returns 復元した {@link CausalEdge}。
   */
  private toEdge(e: CausalEdgeRow): CausalEdge {
    return new CausalEdge({
      id: e.id,
      fromNodeId: e.fromNodeId,
      toNodeId: e.toNodeId,
      weight: new Weight(e.weight),
    });
  }
}
