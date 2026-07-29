import { type Category, type Issue, NodePosition, PublishStatus } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import {
  DeliveryState,
  type DeliveryStatus,
} from "../../../application/delivery/deliveryStatus.ts";
import { DeliveryPill } from "./components/DeliveryPill.tsx";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { ReaderPreviewLink } from "./components/ReaderPreviewLink.tsx";
import { StatusPill } from "./components/StatusPill.tsx";
import { PUBLISH_STATUS_OPTIONS } from "./domainLabels.ts";
import { formatDateTime } from "./formatDateTime.ts";
import { PlusIcon, SearchIcon } from "./layout/icons.tsx";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * 一覧に適用中の絞り込み条件（クエリ文字列そのままの形）。
 * @property q - タイトル/slug の部分一致。空文字なら未指定。
 * @property categoryId - カテゴリ ID。空文字なら「すべて」。
 * @property status - 公開状態。空文字なら「すべて」。
 */
export interface IssueFilter {
  q: string;
  categoryId: string;
  status: string;
}

/**
 * Issue 一覧ページに渡す表示情報。
 * @property issues - 絞り込み後に表示する {@link Issue} の配列。
 * @property total - 絞り込み前の総件数。
 * @property categories - カテゴリ選択肢と表示名の解決に使う {@link Category} の配列。
 * @property filter - 適用中の絞り込み条件。
 * @property deliveryStatuses - Issue ID → 配信状態（{@link DeliveryStatus}）。渡さなければ配信列は空欄。
 * @property aiEnabled - AI 生成が使えるなら `true`（導線を出す）。既定は `false`。
 * @property readerBaseUrl - reader（公開ページ）の基底 URL。未設定なら `null` でプレビュー導線を出さない。
 * @property flash - 直前の操作結果メッセージ（成功）。
 * @property error - 直前の失敗理由（任意）。
 */
export interface IssuesListPageProps {
  issues: readonly Issue[];
  total: number;
  categories: readonly Category[];
  filter: IssueFilter;
  deliveryStatuses?: ReadonlyMap<string, DeliveryStatus>;
  aiEnabled?: boolean;
  readerBaseUrl?: string | null;
  flash?: string;
  error?: string;
}

/**
 * 因果マップのノード内訳（原因 n 件・未来 n 件）を 1 行の文字列にする。
 * @param issue - 対象の {@link Issue}。
 * @returns `原因3・未来4` 形式の要約。
 */
function causalSummary(issue: Issue): string {
  const causes = issue.causalMap.nodes.filter((n) => n.position === NodePosition.Cause).length;
  const futures = issue.causalMap.nodes.filter((n) => n.position === NodePosition.Future).length;
  return `原因${causes}・未来${futures}`;
}

/**
 * コンテンツ（Issue）一覧ページ。絞り込みは GET フォームでサーバ側に投げる（クライアント JS なし）。
 * @param props - 表示情報（{@link IssuesListPageProps}）。
 * @returns 一覧ページの React 要素。
 */
export function IssuesListPage({
  issues,
  total,
  categories,
  filter,
  deliveryStatuses,
  aiEnabled = false,
  readerBaseUrl = null,
  flash,
  error,
}: IssuesListPageProps) {
  const categoryName = new Map(categories.map((c) => [c.id, t(c.name, "ja")]));
  const filtered = issues.length !== total;

  return (
    <>
      <PageHead
        title="コンテンツ"
        description="イシューの公開管理。因果マップを内包した記事単位で、下書き・公開・配信（D1 への publish）を扱う。"
        actions={
          <>
            {/* 配信キャッシュは再生成可能。投影の形を変えたときは全件を作り直す。 */}
            <form method="post" action="/issues/publish-all">
              <button className="btn" type="submit">
                ⟳ 全件を再配信
              </button>
            </form>
            <a className="btn" href="/issues/new">
              <PlusIcon />
              手動で追加
            </a>
            {aiEnabled ? (
              <>
                <a className="btn btn--primary" href="/issues/generate">
                  ✨ AI で作る
                </a>
                <a className="btn" href="/issues/trends">
                  📈 トレンドから作る
                </a>
              </>
            ) : null}
          </>
        }
      />

      <FlashMessage flash={flash} error={error} />

      <form className="filters" method="get" action="/issues">
        <label className="searchbox">
          <SearchIcon />
          <input
            type="search"
            name="q"
            defaultValue={filter.q}
            placeholder="タイトル・スラッグで検索…"
            aria-label="タイトル・スラッグで検索"
          />
        </label>
        <select
          className="selectmini"
          name="categoryId"
          defaultValue={filter.categoryId}
          aria-label="カテゴリで絞り込む"
        >
          <option value="">カテゴリ：すべて</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {t(category.name, "ja")}
            </option>
          ))}
        </select>
        <select
          className="selectmini"
          name="status"
          defaultValue={filter.status}
          aria-label="状態で絞り込む"
        >
          <option value="">状態：すべて</option>
          {PUBLISH_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button className="btn" type="submit">
          絞り込む
        </button>
        {filtered ? (
          <a className="btn btn--ghost" href="/issues">
            条件をクリア
          </a>
        ) : null}
      </form>

      <div className="panel">
        <div className="panel-h">
          <h2>イシュー</h2>
          <span className="r">{filtered ? `${issues.length} / ${total} 件` : `${total} 件`}</span>
        </div>
        <div className="panel-b flush scroll-x">
          <table className="table">
            <thead>
              <tr>
                <th>イシュー</th>
                <th>カテゴリ</th>
                <th>状態</th>
                <th>配信</th>
                <th>公開日時</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {issues.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyRow}>
                    {filtered
                      ? "条件に一致するイシューがありません。"
                      : "まだイシューがありません。「イシューを追加」から作成してください。"}
                  </td>
                </tr>
              ) : (
                issues.map((issue) => {
                  const delivery = deliveryStatuses?.get(issue.id) ?? null;
                  // 未適用なら再配信ボタンを目立たせ、適用済みなら控えめにする（押せない導線は作らない）。
                  const needsPublish =
                    delivery === null || delivery.state !== DeliveryState.UpToDate;
                  return (
                    <tr key={issue.id}>
                      <td>
                        <a className="ttl" href={`/issues/${issue.id}/edit`}>
                          {t(issue.title, "ja")}
                        </a>
                        <div className="sub">
                          {issue.slug.value} · {causalSummary(issue)}
                        </div>
                      </td>
                      <td className="muted">{categoryName.get(issue.categoryId) ?? "—"}</td>
                      <td>
                        <StatusPill status={issue.status} />
                      </td>
                      <td>{delivery ? <DeliveryPill delivery={delivery} /> : null}</td>
                      <td className="mono muted">{formatDateTime(issue.publishedAt)}</td>
                      <td>
                        <div className={styles.rowActions}>
                          <a className="btn btn--sm" href={`/issues/${issue.id}/edit`}>
                            編集
                          </a>
                          {/* 配信済みだけ実ページへ飛ばす（配信前はリンク切れになるので出さない）。 */}
                          <ReaderPreviewLink
                            baseUrl={readerBaseUrl}
                            slug={issue.slug.value}
                            status={issue.status}
                          />
                          {issue.status === PublishStatus.Published ? (
                            // 公開中: 編集後の再配信と、下書きへの取り下げを一覧から直接行える。
                            <>
                              <form method="post" action={`/issues/${issue.id}/publish`}>
                                <button
                                  className={
                                    needsPublish ? "btn btn--sm btn--primary" : "btn btn--sm"
                                  }
                                  type="submit"
                                  title={
                                    needsPublish
                                      ? "編集内容がまだ配信されていません。配信すると reader へ反映されます。"
                                      : "すでに最新の内容が配信済みです。押すと同じ内容で上書き配信します。"
                                  }
                                >
                                  再配信
                                </button>
                              </form>
                              <form method="post" action={`/issues/${issue.id}/unpublish`}>
                                <button className="btn btn--sm btn--danger" type="submit">
                                  下書きに戻す
                                </button>
                              </form>
                            </>
                          ) : (
                            // 下書き: メタタブを経由せず、一発で公開（状態遷移＋D1 反映）できる。
                            <form method="post" action={`/issues/${issue.id}/go-live`}>
                              <button className="btn btn--sm btn--primary" type="submit">
                                公開する
                              </button>
                            </form>
                          )}
                          {/* 削除は確認画面を挟む（admin はクライアント JS を出さないので、ここで
                              いきなり消すと押し間違いが取り返しのつかない操作になる）。 */}
                          <a className="btn btn--sm" href={`/issues/${issue.id}/delete`}>
                            削除
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
