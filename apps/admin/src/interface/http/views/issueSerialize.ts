import type { Issue } from "@clarisse/domain";
import { t } from "@clarisse/i18n";

/**
 * ドメイン {@link Issue} を編集フォーム用の入力 JSON（{@link NewIssueInput} と同形）へ整形する。
 *
 * VO は素の値へ戻す（`slug.value`・`confidence.value`・`weight.value`）。interface 層の
 * プリフィル用シリアライズで、ドメイン→永続化のマッパーとは別物。
 * @param issue - 整形する {@link Issue}。
 * @returns 2 スペースインデントの JSON 文字列。
 */
export function issueToInputJson(issue: Issue): string {
  return JSON.stringify(
    {
      id: issue.id,
      slug: issue.slug.value,
      categoryId: issue.categoryId,
      title: issue.title,
      lead: issue.lead,
      status: issue.status,
      publishedAt: issue.publishedAt,
      causalMap: {
        nodes: issue.causalMap.nodes.map((n) => ({
          id: n.id,
          position: n.position,
          title: n.title,
          description: n.description,
          confidence: n.confidence.value,
          label: n.label,
          parentId: n.parentId,
          order: n.order,
        })),
        edges: issue.causalMap.edges.map((e) => ({
          id: e.id,
          fromNodeId: e.fromNodeId,
          toNodeId: e.toNodeId,
          weight: e.weight.value,
        })),
      },
    },
    null,
    2,
  );
}

/**
 * 一覧表示用に Issue の見出し（英語ロケール）を解決する。
 * @param issue - 対象の {@link Issue}。
 * @returns 英語の見出し文字列。
 */
export function issueTitleEn(issue: Issue): string {
  return t(issue.title, "en");
}
