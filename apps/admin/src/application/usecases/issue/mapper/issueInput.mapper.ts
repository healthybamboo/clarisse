import {
  CausalEdge,
  CausalMap,
  CausalNode,
  Confidence,
  ImageCredit,
  Issue,
  type Mapper,
  Slug,
  Source,
  Weight,
} from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { NewIssueCommand } from "../newIssueCommand.ts";

/**
 * 検証済みコマンド（{@link NewIssueCommand}）→ ドメイン {@link Issue}（T = Issue）。
 *
 * 数値・slug は VO の `of()`（`Slug.of`/`Confidence.of`/`Weight.of`）で境界検証する（不正なら
 * `Invalid*Error` を送出）。構造の不変条件（焦点 1 つ・DAG 等）は本マッパーでは触れず、後段の
 * `Issue.isValid()`/`CausalMap.validate()` に委ねる。DI で解決する（`@injectable`）。
 */
@injectable()
export class IssueInputMapper implements Mapper<NewIssueCommand, Issue> {
  /**
   * 検証済みコマンドをドメイン {@link Issue} へ写す。
   * @param input - interface 層で検証済みの {@link NewIssueCommand}。
   * @returns 構築した {@link Issue}。
   * @throws {import("@clarisse/domain").InvalidValueError} slug/confidence/weight が不正な場合。
   */
  map(input: NewIssueCommand): Issue {
    return new Issue({
      id: input.id,
      slug: Slug.of(input.slug),
      categoryId: input.categoryId,
      title: input.title,
      lead: input.lead,
      status: input.status,
      publishedAt: input.publishedAt,
      heroImageUrl: input.heroImageUrl,
      heroImageCredit:
        input.heroImageCredit === undefined || input.heroImageCredit === null
          ? null
          : ImageCredit.of(input.heroImageCredit),
      heroImageProvenance: input.heroImageProvenance ?? null,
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
              sources: (n.sources ?? []).map((s) =>
                Source.of({
                  outlet: s.outlet,
                  title: s.title,
                  url: s.url,
                  note: s.note,
                  imageUrl: s.imageUrl ?? null,
                }),
              ),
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
