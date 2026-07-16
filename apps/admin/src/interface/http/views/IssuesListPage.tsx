import type { Issue } from "@clarisse/domain";
import { issueTitleEn } from "./issueSerialize.ts";
import styles from "./ui.module.css";

/**
 * Issue 一覧ページ（React）。編集/公開の導線と直前操作の flash を出す。
 * @param props.issues - 表示する {@link Issue} の配列。
 * @param props.flash - 直前の操作結果メッセージ（任意）。
 * @returns 一覧ページの React 要素。
 */
export function IssuesListPage({ issues, flash }: { issues: readonly Issue[]; flash?: string }) {
  return (
    <>
      <div className={styles.toolbar}>
        <h1>Issues</h1>
        <a className="btn btn--ember" href="/issues/new">
          New Issue
        </a>
      </div>
      {flash ? (
        <div className="flash" role="status">
          {flash}
        </div>
      ) : null}
      <table>
        <thead>
          <tr>
            <th>Slug</th>
            <th>Title (EN)</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {issues.length === 0 ? (
            <tr>
              <td colSpan={4} className={styles.empty}>
                まだ Issue がありません。「New Issue」から作成してください。
              </td>
            </tr>
          ) : (
            issues.map((issue) => (
              <tr key={issue.id}>
                <td>
                  <code>{issue.slug.value}</code>
                </td>
                <td>{issueTitleEn(issue)}</td>
                <td>
                  <span className={issue.status === "PUBLISHED" ? "chip chip--positive" : "chip"}>
                    {issue.status}
                  </span>
                </td>
                <td>
                  <div className={styles.rowActions}>
                    <a className="btn btn--ghost" href={`/issues/${issue.id}/edit`}>
                      Edit
                    </a>
                    <form method="post" action={`/issues/${issue.id}/publish`}>
                      <button className="btn btn--ember" type="submit">
                        Publish
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </>
  );
}
