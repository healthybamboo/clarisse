import type { Outlet } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { MEDIA_TYPE_LABELS } from "./mediaTypeLabel.ts";
import styles from "./ui.module.css";

/**
 * Outlet（媒体マスタ）一覧ページ（React）。編集導線と直前操作の flash を出す。
 * @param props.outlets - 表示する {@link Outlet} の配列。
 * @param props.flash - 直前の操作結果メッセージ（任意）。
 * @returns 一覧ページの React 要素。
 */
export function OutletsListPage({
  outlets,
  flash,
}: {
  outlets: readonly Outlet[];
  flash?: string;
}) {
  return (
    <>
      <div className={styles.toolbar}>
        <h1>媒体マスタ</h1>
        <a className="btn btn--ember" href="/outlets/new">
          媒体を追加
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
            <th>媒体名</th>
            <th>Slug</th>
            <th>種別</th>
            <th>状態</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {outlets.length === 0 ? (
            <tr>
              <td colSpan={5} className={styles.empty}>
                まだ媒体がありません。「媒体を追加」から登録してください。
              </td>
            </tr>
          ) : (
            outlets.map((outlet) => (
              <tr key={outlet.id}>
                <td>{t(outlet.name, "ja") || t(outlet.name, "en")}</td>
                <td>
                  <code>{outlet.slug.value}</code>
                </td>
                <td>{MEDIA_TYPE_LABELS[outlet.type]}</td>
                <td>
                  <span className={outlet.status === "PUBLISHED" ? "chip chip--positive" : "chip"}>
                    {outlet.status === "PUBLISHED" ? "公開" : "下書き"}
                  </span>
                </td>
                <td>
                  <div className={styles.rowActions}>
                    <a className="btn btn--ghost" href={`/outlets/${outlet.id}/edit`}>
                      編集
                    </a>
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
