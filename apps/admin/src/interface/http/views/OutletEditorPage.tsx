import { PublishStatus } from "@clarisse/domain";
import { MEDIA_TYPE_OPTIONS } from "./mediaTypeLabel.ts";
import styles from "./ui.module.css";

/**
 * 編集フォームのプリフィル値（平坦な文字列。zod スキーマのフィールドと 1:1）。
 * @property id - 媒体 ID（hidden で保持）。
 * @property slug - URL slug。
 * @property nameEn - 表示名（英語）。
 * @property nameJa - 表示名（日本語）。
 * @property type - 媒体の種別（{@link import("@clarisse/domain").MediaType} の値）。
 * @property status - 公開状態（{@link PublishStatus} の値）。
 */
export interface OutletFormValues {
  id: string;
  slug: string;
  nameEn: string;
  nameJa: string;
  type: string;
  status: string;
}

/**
 * Outlet 作成/編集フォーム（構造化フィールド・React 静的 SSR）。JSON ではなく各項目を個別入力する。
 * @param props.mode - `create`（新規）/ `edit`（更新）。
 * @param props.action - フォームの POST 先。
 * @param props.values - フォームの初期値（{@link OutletFormValues}）。
 * @param props.error - 直前の失敗理由（任意）。
 * @returns 編集フォームの React 要素。
 */
export function OutletEditorPage({
  mode,
  action,
  values,
  error,
}: {
  mode: "create" | "edit";
  action: string;
  values: OutletFormValues;
  error?: string;
}) {
  const heading = mode === "create" ? "媒体を追加" : "媒体を編集";
  return (
    <>
      <div className={styles.toolbar}>
        <h1>{heading}</h1>
        <a className="btn btn--ghost" href="/outlets">
          ← 一覧へ
        </a>
      </div>
      {error ? (
        <div className="error" role="alert">
          {error}
        </div>
      ) : null}
      <form method="post" action={action} className={styles.form}>
        <input type="hidden" name="id" value={values.id} />
        <div className={styles.field}>
          <label htmlFor="slug">Slug</label>
          <input
            id="slug"
            name="slug"
            defaultValue={values.slug}
            placeholder="kurashi-shinpo"
            autoComplete="off"
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="nameEn">媒体名（英語）</label>
          <input
            id="nameEn"
            name="nameEn"
            defaultValue={values.nameEn}
            placeholder="Kurashi Shimpo"
            autoComplete="off"
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="nameJa">媒体名（日本語）</label>
          <input
            id="nameJa"
            name="nameJa"
            defaultValue={values.nameJa}
            placeholder="くらし新報"
            autoComplete="off"
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="type">種別</label>
          <select id="type" name="type" defaultValue={values.type}>
            {MEDIA_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.field}>
          <label htmlFor="status">状態</label>
          <select id="status" name="status" defaultValue={values.status}>
            <option value={PublishStatus.Draft}>下書き</option>
            <option value={PublishStatus.Published}>公開</option>
          </select>
        </div>
        <div className={styles.actions}>
          <button className="btn btn--ember" type="submit">
            保存
          </button>
          <a className="btn btn--ghost" href="/outlets">
            キャンセル
          </a>
        </div>
      </form>
    </>
  );
}
