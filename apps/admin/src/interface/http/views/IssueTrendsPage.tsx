import type { Category } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { PageHead } from "./layout/PageHead.tsx";

/**
 * トレンド候補 1 件（生成に渡すため Issue ID を採番済み）。
 * @property issueId - 生成する Issue の ID（UUID 文字列）。
 * @property headline - 主題の見出し（生成の topic）。
 * @property summary - 要点（生成の context）。
 */
export interface TrendItem {
  issueId: string;
  headline: string;
  summary: string;
}

/**
 * 「トレンドから作る」候補一覧ページ。
 *
 * AI が Web 検索で拾った今の話題を並べ、編集者が 1 つ選んで生成に送る（主題は手入力しない）。
 * 各カードは通常の生成（`/issues/generate`）へ topic/context を渡す薄いフォーム。生成物は下書き。
 * @param props.items - トレンド候補（{@link TrendItem}）。
 * @param props.categories - カテゴリ選択肢。
 * @param props.causeCount - 生成する原因の既定数。
 * @param props.futureCount - 生成する未来の既定数。
 * @param props.error - 直前の失敗理由（任意）。
 * @returns トレンド一覧ページの React 要素。
 */
export function IssueTrendsPage({
  items,
  categories,
  causeCount,
  futureCount,
  error,
}: {
  items: readonly TrendItem[];
  categories: readonly Category[];
  causeCount: number;
  futureCount: number;
  error?: string;
}) {
  return (
    <>
      <PageHead
        title="トレンドから作る"
        description="AI が Web 検索でいまの話題を拾ってきます。主題は入力せず、候補から 1 つ選ぶと因果マップ込みの下書きを生成します。"
        actions={
          <>
            <a className="btn btn--ghost" href="/issues/trends">
              ⟳ 取得し直す
            </a>
            <a className="btn btn--ghost" href="/issues">
              ← 一覧へ
            </a>
          </>
        }
      />

      <FlashMessage error={error} />

      {items.length === 0 ? (
        <div className="panel">
          <div className="panel-b hint">
            トレンド候補を取得できませんでした。「取得し直す」を試すか、時間をおいて再度お試しください。
          </div>
        </div>
      ) : (
        <div className="tlist">
          {items.map((item) => (
            <div className="panel" key={item.issueId}>
              <div className="panel-b">
                <h3 className="tt">{item.headline}</h3>
                <p className="meta">{item.summary}</p>
                <form method="post" action="/issues/generate" className="frow">
                  <input type="hidden" name="id" value={item.issueId} />
                  <input type="hidden" name="topic" value={item.headline} />
                  <input type="hidden" name="context" value={item.summary} />
                  <input type="hidden" name="causeCount" value={causeCount} />
                  <input type="hidden" name="futureCount" value={futureCount} />
                  <select className="selectmini" name="categoryId" aria-label="カテゴリ">
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {t(category.name, "ja")}
                      </option>
                    ))}
                  </select>
                  <button className="btn btn--primary btn--sm" type="submit">
                    ✨ この話題で生成
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
