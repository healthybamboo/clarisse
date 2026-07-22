import { type Category, type Issue, PublishStatus } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { StatusBadge } from "@clarisse/ui";
import { StatusPill } from "./components/StatusPill.tsx";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * ダッシュボードに渡す表示情報。
 * @property issues - 全イシュー（件数集計と直近一覧に使う）。
 * @property categories - カテゴリ（件数とイシューの表示名解決に使う）。
 * @property outletCount - 媒体マスタの件数。
 * @property regionCount - リージョンの件数。
 * @property dbOk - 編集元（MariaDB）へ到達できたなら `true`。
 */
export interface DashboardPageProps {
  issues: readonly Issue[];
  categories: readonly Category[];
  outletCount: number;
  regionCount: number;
  dbOk: boolean;
}

/**
 * 公開状態ごとの件数を数える。
 * @param issues - 対象のイシュー。
 * @param status - 数える公開状態。
 * @returns 該当件数。
 */
function countBy(issues: readonly Issue[], status: PublishStatus): number {
  return issues.filter((issue) => issue.status === status).length;
}

/**
 * 件数を全体に対する百分率（幅指定用）へ変換する。
 * @param count - 対象件数。
 * @param total - 母数。0 なら 0% を返す。
 * @returns `42%` 形式の CSS 幅。
 */
function ratio(count: number, total: number): string {
  return total === 0 ? "0%" : `${Math.round((count / total) * 100)}%`;
}

/**
 * ダッシュボード（`/`）。編集元の実データだけを集計して出す。
 *
 * モックにある自動レビューのスコア・スループット統計は、対応するデータモデルが未実装のため
 * ここには出さない（作り話の数字を置かない）。
 * @param props - 表示情報（{@link DashboardPageProps}）。
 * @returns ダッシュボードの React 要素。
 */
export function DashboardPage({
  issues,
  categories,
  outletCount,
  regionCount,
  dbOk,
}: DashboardPageProps) {
  const total = issues.length;
  const published = countBy(issues, PublishStatus.Published);
  const draft = countBy(issues, PublishStatus.Draft);
  const archived = countBy(issues, PublishStatus.Archived);
  const categoryName = new Map(categories.map((c) => [c.id, t(c.name, "ja")]));
  const recent = [...issues]
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
    .slice(0, 6);

  return (
    <>
      <PageHead
        title="ダッシュボード"
        description={
          <span className={styles.lead}>
            編集元（MariaDB）で記事を編集し、配信キャッシュ（Cloudflare D1）へ publish する。
            ここには編集元の実データだけを出す。
          </span>
        }
        actions={
          <a className="btn btn--primary" href="/issues">
            コンテンツを開く
          </a>
        }
      />

      <div className="stats">
        <div className="stat">
          <div className="k">イシュー総数</div>
          <div className="v">{total}</div>
          <div className="s">因果マップを内包した記事単位</div>
        </div>
        <div className="stat">
          <div className="k">公開中</div>
          <div className="v v--positive">{published}</div>
          <div className="s">配信キャッシュへ写る対象</div>
        </div>
        <div className="stat">
          <div className="k">下書き</div>
          <div className="v v--contested">{draft}</div>
          <div className="s">配信されない編集中の記事</div>
        </div>
        <div className="stat">
          <div className="k">カタログ</div>
          <div className="v">{categories.length}</div>
          <div className="s">
            カテゴリ / 媒体 {outletCount} / リージョン {regionCount}
          </div>
        </div>
      </div>

      <div className="grid-2-1" style={{ marginTop: 18 }}>
        <div className="stack">
          <div className="panel">
            <div className="panel-h">
              <h2>直近のイシュー</h2>
              <a className="r" href="/issues">
                コンテンツ一覧 →
              </a>
            </div>
            <div className="panel-b flush scroll-x">
              <table className="table">
                <thead>
                  <tr>
                    <th>イシュー</th>
                    <th>カテゴリ</th>
                    <th>状態</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.length === 0 ? (
                    <tr>
                      <td colSpan={3} className={styles.emptyRow}>
                        まだイシューがありません。
                      </td>
                    </tr>
                  ) : (
                    recent.map((issue) => (
                      <tr key={issue.id}>
                        <td>
                          <a className="ttl" href={`/issues/${issue.id}/edit`}>
                            {t(issue.title, "ja")}
                          </a>
                          <div className="sub">{issue.slug.value}</div>
                        </td>
                        <td className="muted">{categoryName.get(issue.categoryId) ?? "—"}</td>
                        <td>
                          <StatusPill status={issue.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="panel">
            <div className="panel-h">
              <h2>公開状態の内訳</h2>
            </div>
            <div className="panel-b">
              <div className="gauge">
                <i style={{ width: ratio(published, total), background: "var(--positive)" }} />
                <i style={{ width: ratio(draft, total), background: "var(--contested)" }} />
                <i style={{ width: ratio(archived, total), background: "var(--muted)" }} />
              </div>
              <div className="legend-inline">
                <span className="lg">
                  <i style={{ background: "var(--positive)" }} />
                  公開 {published}
                </span>
                <span className="lg">
                  <i style={{ background: "var(--contested)" }} />
                  下書き {draft}
                </span>
                <span className="lg">
                  <i style={{ background: "var(--muted)" }} />
                  取り下げ {archived}
                </span>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-h">
              <h2>カタログ</h2>
            </div>
            <div className="panel-b">
              <div className="edgeitem">
                リージョン
                <span className="w">{regionCount} 件</span>
              </div>
              <div className="edgeitem">
                媒体
                <span className="w">{outletCount} 件</span>
              </div>
              <div className="edgeitem">
                カテゴリ
                <span className="w">{categories.length} 件</span>
              </div>
              <div className="field hint" style={{ marginTop: 12 }}>
                イシューは公開前にカテゴリが公開済みである必要がある（公開の閉包）。
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-h">
              <h2>編集元の死活</h2>
            </div>
            <div className="panel-b">
              <StatusBadge ok={dbOk} label={`MariaDB · ${dbOk ? "connected" : "unreachable"}`} />
              <div className="field hint" style={{ marginTop: 12 }}>
                詳細は <code>/health</code>。
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
