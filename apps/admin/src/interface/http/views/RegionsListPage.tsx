import type { Region } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { REGION_CODE_LABELS } from "./domainLabels.ts";
import { PlusIcon } from "./layout/icons.tsx";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * Region（配信国/地域）一覧ページ。
 * @param props.regions - 表示する {@link Region} の配列。
 * @param props.flash - 直前の操作結果メッセージ（任意）。
 * @returns 一覧ページの React 要素。
 */
export function RegionsListPage({
  regions,
  flash,
}: {
  regions: readonly Region[];
  flash?: string;
}) {
  return (
    <>
      <PageHead
        title="リージョン"
        description="意見マップや媒体ロスターを国別にスコープする軸。デフォルト／フォールバックは持たない（配信先は必ずいずれかに属する）。"
        actions={
          <a className="btn btn--primary" href="/regions/new">
            <PlusIcon />
            リージョンを追加
          </a>
        }
      />

      <FlashMessage flash={flash} />

      <div className="panel">
        <div className="panel-h">
          <h2>配信リージョン</h2>
          <span className="r">{regions.length} 件</span>
        </div>
        <div className="panel-b flush scroll-x">
          <table className="table">
            <thead>
              <tr>
                <th>リージョン</th>
                <th>コード</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {regions.length === 0 ? (
                <tr>
                  <td colSpan={3} className={styles.emptyRow}>
                    まだリージョンがありません。「リージョンを追加」から登録してください。
                  </td>
                </tr>
              ) : (
                regions.map((region) => (
                  <tr key={region.id}>
                    <td>
                      <a className="ttl" href={`/regions/${region.id}/edit`}>
                        {t(region.name, "ja")}
                      </a>
                      <div className="sub">{REGION_CODE_LABELS[region.code] ?? "未知のコード"}</div>
                    </td>
                    <td className="mono muted">{region.code}</td>
                    <td>
                      <div className={styles.rowActions}>
                        <a className="btn btn--sm" href={`/regions/${region.id}/edit`}>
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
