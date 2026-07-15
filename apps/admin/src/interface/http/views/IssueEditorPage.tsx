import styles from "./ui.module.css";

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
 * Issue 作成/編集フォーム（JSON テキストエリア・React）。
 * @param props.mode - `create`（新規）/ `edit`（更新）。
 * @param props.action - フォームの POST 先。
 * @param props.jsonText - テキストエリアの初期値（入力 JSON）。
 * @param props.error - 直前の失敗理由（任意）。
 * @returns 編集フォームの React 要素。
 */
export function IssueEditorPage({
  mode,
  action,
  jsonText,
  error,
}: {
  mode: "create" | "edit";
  action: string;
  jsonText: string;
  error?: string;
}) {
  const heading = mode === "create" ? "New Issue" : "Edit Issue";
  return (
    <>
      <div className={styles.toolbar}>
        <h1>{heading}</h1>
        <a className="btn btn--ghost" href="/issues">
          ← Back
        </a>
      </div>
      {error ? (
        <div className="error" role="alert">
          {error}
        </div>
      ) : null}
      <form method="post" action={action}>
        <textarea name="payload" spellCheck={false} defaultValue={jsonText} />
        <div className={styles.actions}>
          <button className="btn btn--ember" type="submit">
            Save
          </button>
          <a className="btn btn--ghost" href="/issues">
            Cancel
          </a>
        </div>
      </form>
    </>
  );
}
