import { escapeHtml, htmlPage } from "./layout.ts";

/** 新規作成フォームの初期 JSON テンプレート。 */
export const NEW_ISSUE_TEMPLATE = JSON.stringify(
  {
    id: "",
    slug: "",
    categoryId: "",
    title: { en: "", ja: "" },
    lead: { en: "", ja: "" },
    status: "DRAFT",
    publishedAt: null,
    causalMap: {
      nodes: [
        {
          id: "n-focal",
          position: "FOCAL",
          title: { en: "", ja: "" },
          description: { en: "", ja: "" },
          confidence: 80,
          label: "FACT",
          parentId: null,
          order: 0,
        },
      ],
      edges: [],
    },
  },
  null,
  2,
);

/**
 * Issue 作成/編集フォーム（JSON テキストエリア）の HTML を組み立てる。
 * @param params - 表示パラメータ。
 * @param params.mode - `create`（新規）/ `edit`（更新）。
 * @param params.action - フォームの POST 先。
 * @param params.jsonText - テキストエリアの初期値（入力 JSON）。
 * @param params.error - 直前の失敗理由（任意）。
 * @returns 完全な HTML 文字列。
 */
export function renderIssueEditor(params: {
  mode: "create" | "edit";
  action: string;
  jsonText: string;
  error?: string;
}): string {
  const heading = params.mode === "create" ? "New Issue" : "Edit Issue";
  const errorHtml = params.error ? `<div class="error">${escapeHtml(params.error)}</div>` : "";
  return htmlPage(
    heading,
    `<div class="toolbar"><h1>${escapeHtml(heading)}</h1><a class="btn btn--ghost" href="/issues">← Back</a></div>
${errorHtml}
<form method="post" action="${escapeHtml(params.action)}">
<textarea name="payload" spellcheck="false">${escapeHtml(params.jsonText)}</textarea>
<div class="actions">
<button class="btn btn--ember" type="submit">Save</button>
<a class="btn btn--ghost" href="/issues">Cancel</a>
</div>
</form>`,
  );
}
