import type { Issue } from "@clarisse/domain";
import { issueTitleEn } from "./issueSerialize.ts";
import { escapeHtml, htmlPage } from "./layout.ts";

/**
 * Issue 一覧ページの HTML を組み立てる（編集/公開の導線つき）。
 * @param issues - 表示する {@link Issue} の配列。
 * @param flash - 直前の操作結果メッセージ（任意）。
 * @returns 完全な HTML 文字列。
 */
export function renderIssuesList(issues: readonly Issue[], flash?: string): string {
  const flashHtml = flash ? `<div class="flash">${escapeHtml(flash)}</div>` : "";
  const rows =
    issues.length === 0
      ? `<tr><td colspan="4" style="color:var(--muted)">まだ Issue がありません。「New Issue」から作成してください。</td></tr>`
      : issues
          .map((issue) => {
            const id = escapeHtml(issue.id);
            const statusClass = `status status-${escapeHtml(issue.status)}`;
            return `<tr>
<td><code>${escapeHtml(issue.slug.value)}</code></td>
<td>${escapeHtml(issueTitleEn(issue))}</td>
<td><span class="${statusClass}">${escapeHtml(issue.status)}</span></td>
<td><div class="row-actions">
<a class="btn" href="/issues/${id}/edit">Edit</a>
<form method="post" action="/issues/${id}/publish" style="margin:0"><button class="btn btn-primary" type="submit">Publish</button></form>
</div></td>
</tr>`;
          })
          .join("\n");

  return htmlPage(
    "Issues",
    `<div class="toolbar"><h1>Issues</h1><a class="btn btn-primary" href="/issues/new">New Issue</a></div>
${flashHtml}
<table>
<thead><tr><th>Slug</th><th>Title (EN)</th><th>Status</th><th>Actions</th></tr></thead>
<tbody>
${rows}
</tbody>
</table>`,
  );
}
