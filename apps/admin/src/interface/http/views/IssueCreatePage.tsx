import { type Category, PublishStatus } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { PUBLISH_STATUS_OPTIONS } from "./domainLabels.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * 新規作成フォームのプリフィル値（平坦な文字列。zod スキーマのフィールドと 1:1）。
 * @property id - 採番済みの Issue ID（hidden で保持）。
 * @property focalNodeId - 採番済みの焦点ノード ID（hidden で保持）。
 * @property slug - URL slug。
 * @property categoryId - カテゴリ ID。
 * @property titleEn - 見出し（英語）。
 * @property titleJa - 見出し（日本語）。
 * @property leadEn - リード文（英語）。
 * @property leadJa - リード文（日本語）。
 * @property status - 公開状態。
 */
export interface IssueCreateFormValues {
  id: string;
  focalNodeId: string;
  slug: string;
  categoryId: string;
  titleEn: string;
  titleJa: string;
  leadEn: string;
  leadJa: string;
  status: string;
}

/**
 * Issue 新規作成ページ。メタだけを入力し、焦点ノード 1 つを持つ下書きを作る。
 *
 * 原因・未来ノードとエッジは作成後の「因果マップ」タブで足す（焦点ノードがちょうど 1 つという
 * 不変条件を、作成時点で必ず満たすため）。
 * @param props.values - フォームの初期値（{@link IssueCreateFormValues}）。
 * @param props.categories - カテゴリ選択肢。
 * @param props.error - 直前の失敗理由（任意）。
 * @returns 新規作成ページの React 要素。
 */
export function IssueCreatePage({
  values,
  categories,
  error,
}: {
  values: IssueCreateFormValues;
  categories: readonly Category[];
  error?: string;
}) {
  return (
    <>
      <PageHead
        title="イシューを追加"
        description="まずメタだけを入力して下書きを作る。因果マップは作成後のエディタで組み立てる。"
        actions={
          <a className="btn btn--ghost" href="/issues">
            ← 一覧へ
          </a>
        }
      />

      <FlashMessage error={error} />

      <form method="post" action="/issues">
        <input type="hidden" name="id" value={values.id} />
        <input type="hidden" name="focalNodeId" value={values.focalNodeId} />
        {/* 編集画面（メタタブ）と同じ並び: 本文は横幅いっぱいの縦積み、短い項目は別パネル。 */}
        <div className="stack">
          <div className="panel">
            <div className="panel-h">
              <h2>本文</h2>
              <span className="r">上が English・下が 日本語</span>
            </div>
            <div className="panel-b">
              <div className="field">
                <label htmlFor="titleEn">タイトル (i18n)</label>
                <div className="i18n">
                  <div className="lc">
                    <input
                      className="input"
                      id="titleEn"
                      name="titleEn"
                      defaultValue={values.titleEn}
                      aria-label="タイトル English"
                    />
                    <span className="lg">EN</span>
                  </div>
                  <div className="lc">
                    <input
                      className="input"
                      id="titleJa"
                      name="titleJa"
                      defaultValue={values.titleJa}
                      aria-label="タイトル 日本語"
                    />
                    <span className="lg">JA</span>
                  </div>
                </div>
                <div className="hint">英語の見出しは必須（配信の判定に使う）。</div>
              </div>
              <div className="field">
                <label htmlFor="leadEn">リード文 (i18n)</label>
                <div className="i18n">
                  <div className="lc">
                    <textarea
                      className="textarea textarea--tall"
                      id="leadEn"
                      name="leadEn"
                      defaultValue={values.leadEn}
                      aria-label="リード文 English"
                    />
                    <span className="lg">EN</span>
                  </div>
                  <div className="lc">
                    <textarea
                      className="textarea textarea--tall"
                      id="leadJa"
                      name="leadJa"
                      defaultValue={values.leadJa}
                      aria-label="リード文 日本語"
                    />
                    <span className="lg">JA</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-h">
              <h2>分類と公開</h2>
              <span className="r">短い項目</span>
            </div>
            <div className="panel-b">
              <div className="grid2">
                <div className="field">
                  <label htmlFor="slug">スラッグ</label>
                  <input
                    className="input"
                    id="slug"
                    name="slug"
                    defaultValue={values.slug}
                    placeholder="yen-breaks-160"
                    autoComplete="off"
                  />
                  <div className="hint">URL に使う一意な識別子。英小文字・数字・ハイフン。</div>
                </div>
                <div className="field">
                  <label htmlFor="categoryId">カテゴリ</label>
                  <select
                    className="select"
                    id="categoryId"
                    name="categoryId"
                    defaultValue={values.categoryId}
                  >
                    {categories.length === 0 ? (
                      <option value="">（カテゴリが未登録です）</option>
                    ) : null}
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {t(category.name, "ja")}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="status">公開状態</label>
                  <select
                    className="select"
                    id="status"
                    name="status"
                    defaultValue={values.status || PublishStatus.Draft}
                  >
                    {PUBLISH_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <div className="hint">下書きのまま作り、内容が揃ってから公開に切り替える。</div>
                </div>
              </div>
              <input type="hidden" name="publishedAt" value="" />
            </div>
          </div>

          <div className={styles.formActions}>
            <button className="btn btn--primary" type="submit">
              下書きを作成
            </button>
            <a className="btn btn--ghost" href="/issues">
              キャンセル
            </a>
          </div>
        </div>
      </form>
    </>
  );
}
