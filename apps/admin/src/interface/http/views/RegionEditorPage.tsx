import { FlashMessage } from "./components/FlashMessage.tsx";
import { REGION_CODE_OPTIONS } from "./domainLabels.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * 編集フォームのプリフィル値（平坦な文字列。zod スキーマのフィールドと 1:1）。
 * @property id - リージョン ID（hidden で保持）。
 * @property code - 地域コード（{@link import("@clarisse/domain").RegionCode} の値）。
 * @property nameEn - 表示名（英語）。
 * @property nameJa - 表示名（日本語）。
 */
export interface RegionFormValues {
  id: string;
  code: string;
  nameEn: string;
  nameJa: string;
}

/**
 * Region 作成/編集フォーム（構造化フィールド・React 静的 SSR）。
 * @param props.mode - `create`（新規）/ `edit`（更新）。
 * @param props.action - フォームの POST 先。
 * @param props.values - フォームの初期値（{@link RegionFormValues}）。
 * @param props.error - 直前の失敗理由（任意）。
 * @returns 編集フォームの React 要素。
 */
export function RegionEditorPage({
  mode,
  action,
  values,
  error,
}: {
  mode: "create" | "edit";
  action: string;
  values: RegionFormValues;
  error?: string;
}) {
  return (
    <>
      <PageHead
        title={mode === "create" ? "リージョンを追加" : "リージョンを編集"}
        description="コードは配信クエリのフィルタに使う安定した識別子。増やすときはドメインの RegionCode に追加する。"
        actions={
          <a className="btn btn--ghost" href="/regions">
            ← 一覧へ
          </a>
        }
      />

      <FlashMessage error={error} />

      <form method="post" action={action}>
        <input type="hidden" name="id" value={values.id} />
        <div className="panel">
          <div className="panel-b">
            <div className="field">
              <label htmlFor="code">地域コード</label>
              <select className="select" id="code" name="code" defaultValue={values.code}>
                {REGION_CODE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.value} — {option.label}
                  </option>
                ))}
              </select>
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
                    placeholder="Japan"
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
                    placeholder="日本"
                    autoComplete="off"
                  />
                  <span className="lg">JA</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.formActions}>
          <button className="btn btn--primary" type="submit">
            保存
          </button>
          <a className="btn btn--ghost" href="/regions">
            キャンセル
          </a>
        </div>
      </form>
    </>
  );
}
