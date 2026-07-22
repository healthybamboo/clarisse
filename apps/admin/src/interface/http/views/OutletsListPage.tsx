import type { Outlet } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { StatusPill } from "./components/StatusPill.tsx";
import { PlusIcon } from "./layout/icons.tsx";
import { PageHead } from "./layout/PageHead.tsx";
import { MEDIA_TYPE_LABELS } from "./mediaTypeLabel.ts";
import styles from "./ui.module.css";

/**
 * Outlet（媒体マスタ）一覧ページ。編集導線と直前操作の flash を出す。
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
      <PageHead
        title="媒体"
        description="スタンス・記事から参照される媒体マスタ。国別の有効/無効は各リージョンの詳細で管理する。"
        actions={
          <a className="btn btn--primary" href="/outlets/new">
            <PlusIcon />
            媒体を追加
          </a>
        }
      />

      <FlashMessage flash={flash} />

      <div className="panel">
        <div className="panel-h">
          <h2>媒体マスタ</h2>
          <span className="r">{outlets.length} 件</span>
        </div>
        <div className="panel-b flush scroll-x">
          <table className="table">
            <thead>
              <tr>
                <th>媒体</th>
                <th>種別</th>
                <th>状態</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {outlets.length === 0 ? (
                <tr>
                  <td colSpan={4} className={styles.emptyRow}>
                    まだ媒体がありません。「媒体を追加」から登録してください。
                  </td>
                </tr>
              ) : (
                outlets.map((outlet) => (
                  <tr key={outlet.id}>
                    <td>
                      <a className="ttl" href={`/outlets/${outlet.id}/edit`}>
                        {t(outlet.name, "ja")}
                      </a>
                      <div className="sub">{outlet.slug.value}</div>
                    </td>
                    <td className="muted">{MEDIA_TYPE_LABELS[outlet.type]}</td>
                    <td>
                      <StatusPill status={outlet.status} />
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <a className="btn btn--sm" href={`/outlets/${outlet.id}/edit`}>
                          編集
                        </a>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
