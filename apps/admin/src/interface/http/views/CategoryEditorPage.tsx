import { FlashMessage } from "./components/FlashMessage.tsx";
import { CATEGORY_COLOR_TOKEN_OPTIONS, PUBLISH_STATUS_OPTIONS } from "./domainLabels.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * 編集フォームのプリフィル値（平坦な文字列。zod スキーマのフィールドと 1:1）。
 * @property id - カテゴリ ID（hidden で保持）。
 * @property slug - URL slug。
 * @property nameEn - 表示名（英語）。
 * @property nameJa - 表示名（日本語）。
 * @property colorToken - テーマのカラートークン名（例 `--cat-econ`）。
 * @property status - 公開状態（{@link import("@clarisse/domain").PublishStatus} の値）。
 */
export interface CategoryFormValues {
  id: string;
  slug: string;
  nameEn: string;
  nameJa: string;
  colorToken: string;
  status: string;
}

/**
 * Category 作成/編集フォーム（構造化フィールド・React 静的 SSR）。
 * @param props.mode - `create`（新規）/ `edit`（更新）。
 * @param props.action - フォームの POST 先。
 * @param props.values - フォームの初期値（{@link CategoryFormValues}）。
 * @param props.error - 直前の失敗理由（任意）。
 * @returns 編集フォームの React 要素。
 */
export function CategoryEditorPage({
  mode,
  action,
  values,
  error,
}: {
  mode: "create" | "edit";
  action: string;
  values: CategoryFormValues;
  error?: string;
}) {
  const heading = mode === "create" ? "カテゴリを追加" : "カテゴリを編集";
  return (
    <>
      <PageHead
        title={heading}
        description="コンテンツから参照される共有マスタ。公開前に参照されないよう、状態は下書きから始める。"
        actions={
          <a className="btn btn--ghost" href="/categories">
            ← 一覧へ
          </a>
        }
      />

      <FlashMessage error={error} />

      <form method="post" action={action}>
        <input type="hidden" name="id" value={values.id} />
        <div className="grid2">
          <div className="panel">
            <div className="panel-b">
              <div className="field">
                <label htmlFor="slug">スラッグ</label>
                <input
                  className="input"
                  id="slug"
                  name="slug"
                  defaultValue={values.slug}
                  placeholder="econ"
                  autoComplete="off"
                />
                <div className="hint">URL に使う一意な識別子。英小文字・数字・ハイフン。</div>
              </div>
              <div className="field">
                <label htmlFor="nameEn">表示名 (i18n)</label>
                <div className="i18n">
                  <div className="lc">
                    <input
                      className="input"
                      id="nameEn"
                      name="nameEn"
                      defaultValue={values.nameEn}
                      placeholder="Economy"
                      autoComplete="off"
                    />
                    <span className="lg">EN</span>
                  </div>
                  <div className="lc">
                    <input
                      className="input"
                      id="nameJa"
                      name="nameJa"
                      defaultValue={values.nameJa}
                      placeholder="経済"
                      autoComplete="off"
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
                <label htmlFor="colorToken">カラートークン</label>
                <select
                  className="select"
                  id="colorToken"
                  name="colorToken"
                  defaultValue={values.colorToken}
                >
                  {CATEGORY_COLOR_TOKEN_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} — {opt.value}
                    </option>
                  ))}
                </select>
                <div className="hint">
                  見出しの配色。実際の色の定義はテーマ（theme.css）が持つ。
                </div>
              </div>
              <div className="field">
                <label htmlFor="status">状態</label>
                <select className="select" id="status" name="status" defaultValue={values.status}>
                  {PUBLISH_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <div className="hint">公開済みのカテゴリだけが配信キャッシュへ写る。</div>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.formActions}>
          <button className="btn btn--primary" type="submit">
            保存
          </button>
          <a className="btn btn--ghost" href="/categories">
            キャンセル
          </a>
        </div>
      </form>
    </>
  );
}
