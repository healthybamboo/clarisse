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
import { injectable } from "tsyringe";
import type { NewIssueInput } from "../issueInput.schema.ts";

/**
 * 検証済み入力（{@link NewIssueInput}）→ ドメイン {@link Issue}（T = Issue）。
 *
 * 数値・slug は VO の `of()`（`Slug.of`/`Confidence.of`/`Weight.of`）で境界検証する（不正なら
 * `Invalid*Error` を送出）。構造の不変条件（焦点 1 つ・DAG 等）は本マッパーでは触れず、後段の
 * `Issue.isValid()`/`CausalMap.validate()` に委ねる。DI で解決する（`@injectable`）。
 */
@injectable()
export class IssueInputMapper implements Mapper<NewIssueInput, Issue> {
  /**
   * 検証済み入力をドメイン {@link Issue} へ写す。
   * @param input - zod で検証済みの {@link NewIssueInput}。
   * @returns 構築した {@link Issue}。
   * @throws {import("@clarisse/domain").InvalidValueError} slug/confidence/weight が不正な場合。
   */
  map(input: NewIssueInput): Issue {
    return new Issue({
      id: input.id,
      slug: Slug.of(input.slug),
      categoryId: input.categoryId,
      title: input.title,
      lead: input.lead,
      status: input.status,
      publishedAt: input.publishedAt,
      causalMap: new CausalMap({
        nodes: input.causalMap.nodes.map(
          (n) =>
            new CausalNode({
              id: n.id,
              position: n.position,
              title: n.title,
              description: n.description,
              confidence: Confidence.of(n.confidence),
              label: n.label,
              parentId: n.parentId,
              order: n.order,
            }),
        ),
        edges: input.causalMap.edges.map(
          (e) =>
            new CausalEdge({
              id: e.id,
              fromNodeId: e.fromNodeId,
              toNodeId: e.toNodeId,
              weight: Weight.of(e.weight),
            }),
        ),
      }),
    });
  }
}
