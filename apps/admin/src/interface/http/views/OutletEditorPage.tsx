import { FlashMessage } from "./components/FlashMessage.tsx";
import { PUBLISH_STATUS_OPTIONS } from "./domainLabels.ts";
import { PageHead } from "./layout/PageHead.tsx";
import { MEDIA_TYPE_OPTIONS } from "./mediaTypeLabel.ts";
import { REGION_CODE_OPTIONS } from "./regionCodeLabel.ts";
import styles from "./ui.module.css";

/**
 * 編集フォームのプリフィル値（平坦な文字列。zod スキーマのフィールドと 1:1）。
 * @property id - 媒体 ID（hidden で保持）。
 * @property slug - URL slug。
 * @property nameEn - 表示名（英語）。
 * @property nameJa - 表示名（日本語）。
 * @property type - 媒体の種別（{@link import("@clarisse/domain").MediaType} の値）。
 * @property regionCode - 配信リージョン（{@link import("@clarisse/domain").RegionCode} の値）。
 * @property status - 公開状態（{@link import("@clarisse/domain").PublishStatus} の値）。
 */
export interface OutletFormValues {
  id: string;
  slug: string;
  nameEn: string;
  nameJa: string;
  type: string;
  regionCode: string;
  status: string;
}

/**
 * Outlet 作成/編集フォーム（構造化フィールド・React 静的 SSR）。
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
      <PageHead
        title={heading}
        description="スタンス・記事から参照される共有マスタ。公開前に参照されないよう、状態は下書きから始める。"
        actions={
          <a className="btn btn--ghost" href="/outlets">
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
                  placeholder="kurashi-shinpo"
                  autoComplete="off"
                />
                <div className="hint">URL に使う一意な識別子。英小文字・数字・ハイフン。</div>
              </div>
              <div className="field">
                <label htmlFor="nameEn">媒体名 (i18n)</label>
                <div className="i18n">
                  <div className="lc">
                    <input
                      className="input"
                      id="nameEn"
                      name="nameEn"
                      defaultValue={values.nameEn}
                      placeholder="Kurashi Shimpo"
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
                      placeholder="くらし新報"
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
                <label htmlFor="type">種別</label>
                <select className="select" id="type" name="type" defaultValue={values.type}>
                  {MEDIA_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="regionCode">配信リージョン</label>
                <select
                  className="select"
                  id="regionCode"
                  name="regionCode"
                  defaultValue={values.regionCode}
                >
                  {REGION_CODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <div className="hint">
                  国際（INTL）は全読者に表示。日本/米国はその地域の読者にだけ表示される。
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
                <div className="hint">公開済みの媒体だけが配信キャッシュへ写る。</div>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.formActions}>
          <button className="btn btn--primary" type="submit">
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
