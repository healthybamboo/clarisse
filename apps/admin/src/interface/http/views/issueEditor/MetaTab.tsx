import { type Category, type Issue, NodePosition } from "@clarisse/domain";
import { type I18nText, t } from "@clarisse/i18n";
import { PUBLISH_STATUS_OPTIONS } from "../domainLabels.ts";
import styles from "../ui.module.css";

/**
 * 「メタ」タブ。Issue 本体（因果マップ以外）を構造化フォームで編集する。
 *
 * ドメインの {@link Issue} が持つ項目だけを出す。モックにあるヒーロー画像・速報フラグは
 * まだドメインに無いため置かない（入力しても保存先が無いため）。
 * @param props.issue - 編集対象の {@link Issue}。
 * @param props.categories - カテゴリ選択肢。
 * @returns メタタブの React 要素。
 */
export function MetaTab({ issue, categories }: { issue: Issue; categories: readonly Category[] }) {
  return (
    <form method="post" action={`/issues/${issue.id}/meta`}>
      <input type="hidden" name="id" value={issue.id} />
      <div className="grid2">
        <div className="panel">
          <div className="panel-b">
            <div className="field">
              <label htmlFor="slug">スラッグ</label>
              <input
                className="input"
                id="slug"
                name="slug"
                defaultValue={issue.slug.value}
                autoComplete="off"
              />
              <div className="hint">URL に使う一意な識別子。英小文字・数字・ハイフン。</div>
            </div>
            <div className="field">
              <label htmlFor="titleEn">タイトル (i18n)</label>
              <div className="i18n">
                <div className="lc">
                  <input
                    className="input"
                    id="titleEn"
                    name="titleEn"
                    defaultValue={issue.title.en}
                  />
                  <span className="lg">EN</span>
                </div>
                <div className="lc">
                  <input
                    className="input"
                    id="titleJa"
                    name="titleJa"
                    defaultValue={issue.title.ja}
                  />
                  <span className="lg">JA</span>
                </div>
              </div>
            </div>
            <div className="field">
              <label htmlFor="leadEn">リード文 (i18n)</label>
              <div className="i18n">
                <div className="lc">
                  <textarea
                    className="textarea"
                    id="leadEn"
                    name="leadEn"
                    defaultValue={issue.lead.en}
                  />
                  <span className="lg">EN</span>
                </div>
                <div className="lc">
                  <textarea
                    className="textarea"
                    id="leadJa"
                    name="leadJa"
                    defaultValue={issue.lead.ja}
                  />
                  <span className="lg">JA</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-b">
            <div className="field">
              <label htmlFor="categoryId">カテゴリ</label>
              <select
                className="select"
                id="categoryId"
                name="categoryId"
                defaultValue={issue.categoryId}
              >
                {categories.length === 0 ? (
                  <option value={issue.categoryId}>（カテゴリ未登録）</option>
                ) : null}
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {t(category.name, "ja")}
                  </option>
                ))}
              </select>
              <div className="hint">
                配信するにはカテゴリが公開済みである必要がある（公開の閉包）。
              </div>
            </div>
            <div className="field">
              <label htmlFor="status">公開状態</label>
              <select className="select" id="status" name="status" defaultValue={issue.status}>
                {PUBLISH_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="publishedAt">公開日時</label>
              <input
                className="input"
                id="publishedAt"
                name="publishedAt"
                defaultValue={issue.publishedAt ?? ""}
                placeholder="2026-07-03T09:12:00Z"
                autoComplete="off"
              />
              <div className="hint">ISO 8601 UTC。空なら未公開として扱う。</div>
            </div>
            <div className="field">
              <label htmlFor="focalNode">注目ノード</label>
              <input
                className="input"
                id="focalNode"
                defaultValue={t(focalTitle(issue), "ja")}
                disabled
              />
              <div className="hint">
                role = focus のノードはちょうど 1 つ。「因果マップ」タブで編集する。
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.formActions}>
        <button className="btn btn--primary" type="submit">
          メタを保存
        </button>
        <a className="btn btn--ghost" href="/issues">
          一覧へ戻る
        </a>
      </div>
    </form>
  );
}

/**
 * 焦点ノードの見出しを取り出す（表示専用）。
 * @param issue - 対象の {@link Issue}。
 * @returns 焦点ノードの見出し（{@link I18nText}）。見つからなければ Issue の見出し。
 */
function focalTitle(issue: Issue): I18nText {
  const focal = issue.causalMap.nodes.find((node) => node.position === NodePosition.Focal);
  return focal?.title ?? issue.title;
}
