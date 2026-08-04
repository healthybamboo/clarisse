import type { Issue, Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { NewIssueCommand } from "../newIssueCommand.ts";

/**
 * ドメイン {@link Issue} → 検証済みコマンド（{@link NewIssueCommand}。T = NewIssueCommand）。
 *
 * 部分編集（メタだけ／1 ノードだけ）のユースケースが「既存の Issue をコマンドへ戻し、一部だけ
 * 差し替えて保存し直す」ために使う。VO は素の値へ戻す（`slug.value`・`confidence.value`・
 * `weight.value`）。{@link import("./issueInput.mapper.ts").IssueInputMapper} の逆方向。
 */
@injectable()
export class IssueCommandMapper implements Mapper<Issue, NewIssueCommand> {
  /**
   * ドメイン {@link Issue} をコマンドへ写す。
   * @param issue - 変換元の {@link Issue}。
   * @returns 同じ内容を表す {@link NewIssueCommand}。
   */
  map(issue: Issue): NewIssueCommand {
    return {
      id: issue.id,
      slug: issue.slug.value,
      categoryId: issue.categoryId,
      title: { ...issue.title },
      lead: { ...issue.lead },
      status: issue.status,
      publishedAt: issue.publishedAt,
      heroImageUrl: issue.heroImageUrl,
      heroImageCredit:
        issue.heroImageCredit === null
          ? null
          : { outlet: issue.heroImageCredit.outlet, url: issue.heroImageCredit.url },
      heroImageProvenance: issue.heroImageProvenance,
      causalMap: {
        nodes: issue.causalMap.nodes.map((node) => ({
          id: node.id,
          position: node.position,
          title: { ...node.title },
          description: { ...node.description },
          confidence: node.confidence.value,
          label: node.label,
          parentId: node.parentId,
          order: node.order,
          sources: node.sources.map((s) => ({
            outlet: s.outlet,
            title: s.title,
            url: s.url,
            note: { ...s.note },
          })),
        })),
        edges: issue.causalMap.edges.map((edge) => ({
          id: edge.id,
          fromNodeId: edge.fromNodeId,
          toNodeId: edge.toNodeId,
          weight: edge.weight.value,
        })),
      },
    };
  }
}
