import type { Category } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { StatusPill } from "./components/StatusPill.tsx";
import { CATEGORY_COLOR_TOKEN_LABELS } from "./domainLabels.ts";
import { PlusIcon } from "./layout/icons.tsx";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * Category（記事カテゴリ）一覧ページ。編集導線と直前操作の flash を出す。
 * @param props.categories - 表示する {@link Category} の配列。
 * @param props.flash - 直前の操作結果メッセージ（任意）。
 * @returns 一覧ページの React 要素。
 */
export function CategoriesListPage({
  categories,
  flash,
}: {
  categories: readonly Category[];
  flash?: string;
}) {
  return (
    <>
      <PageHead
        title="カテゴリ"
        description="コンテンツを分類する共有マスタ。配色はテーマのカラートークンで指定し、公開済みのカテゴリだけが配信キャッシュへ写る。"
        actions={
          <a className="btn btn--primary" href="/categories/new">
            <PlusIcon />
            カテゴリを追加
          </a>
        }
      />

      <FlashMessage flash={flash} />

      <div className="panel">
        <div className="panel-h">
          <h2>カテゴリマスタ</h2>
          <span className="r">{categories.length} 件</span>
        </div>
        <div className="panel-b flush scroll-x">
          <table className="table">
            <thead>
              <tr>
                <th>表示名</th>
                <th>スラッグ</th>
                <th>カラートークン</th>
                <th>状態</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {categories.length === 0 ? (
                <tr>
                  <td colSpan={5} className={styles.emptyRow}>
                    まだカテゴリがありません。「カテゴリを追加」から登録してください。
                  </td>
                </tr>
              ) : (
                categories.map((category) => (
                  <tr key={category.id}>
                    <td>
                      <a className="ttl" href={`/categories/${category.id}/edit`}>
                        {t(category.name, "ja")}
                      </a>
                      <div className="sub">{t(category.name, "en")}</div>
                    </td>
                    <td className="mono muted">{category.slug.value}</td>
                    <td>
                      <span className="mono">{category.colorToken}</span>
                      <div className="sub">
                        {CATEGORY_COLOR_TOKEN_LABELS[category.colorToken] ?? "テーマ外のトークン"}
                      </div>
                    </td>
                    <td>
                      <StatusPill status={category.status} />
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <a className="btn btn--sm" href={`/categories/${category.id}/edit`}>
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
