import type { Category } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { PageHead } from "./layout/PageHead.tsx";

/**
 * トレンド候補 1 件（生成に渡すため Issue ID を採番済み）。
 * @property issueId - 生成する Issue の ID（UUID 文字列）。
 * @property headline - 主題の見出し（生成の topic）。
 * @property summary - 要点（生成の context）。
 * @property occurredOn - その出来事の日（`YYYY-MM-DD`）。編集者が鮮度を確かめられるように出す。
 * @property categoryId - AI が分類したカテゴリの ID（`<select>` の初期選択）。分類できなかった
 *   なら `null`（＝未選択。編集者が選ぶ）。
 */
export interface TrendItem {
  issueId: string;
  headline: string;
  summary: string;
  occurredOn: string | null;
  categoryId: string | null;
}

/**
 * 「トレンドから作る」候補一覧ページ。
 *
 * AI が Web 検索で拾った今の話題を並べ、編集者が**複数チェック**して一括生成に送る（主題は手入力しない）。
 * 全候補を 1 つのフォームに収め、チェックした候補ぶんだけ `/issues/generate-batch` が直列で下書きにする。
 * @param props.items - トレンド候補（{@link TrendItem}）。
 * @param props.categories - カテゴリ選択肢。
 * @param props.causeCount - 生成する原因の既定数。
 * @param props.futureCount - 生成する未来の既定数。
 * @param props.flash - 直前の操作結果メッセージ（任意）。
 * @param props.error - 直前の失敗理由（任意）。
 * @returns トレンド一覧ページの React 要素。
 */
export function IssueTrendsPage({
  items,
  categories,
  causeCount,
  futureCount,
  flash,
  error,
}: {
  items: readonly TrendItem[];
  categories: readonly Category[];
  causeCount: number;
  futureCount: number;
  flash?: string;
  error?: string;
}) {
  return (
    <>
      <PageHead
        title="トレンドから作る"
        description="AI が Web 検索でいまの話題を拾ってきます。生成したい話題にチェックを入れ、下の「まとめて生成」で複数の下書きを一度に作れます（直列処理）。"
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

      <FlashMessage flash={flash} error={error} />

      {items.length === 0 ? (
        <div className="panel">
          <div className="panel-b hint">
            トレンド候補を取得できませんでした。「取得し直す」を試すか、時間をおいて再度お試しください。
          </div>
        </div>
      ) : (
        <form method="post" action="/issues/generate-batch">
          <input type="hidden" name="causeCount" value={causeCount} />
          <input type="hidden" name="futureCount" value={futureCount} />
          <div className="tlist">
            {items.map((item) => (
              <div className="panel tcard" key={item.issueId}>
                <div className="panel-b">
                  <label className="tcheck">
                    <input type="checkbox" name="selected" value={item.issueId} />
                    <span className="tt">{item.headline}</span>
                  </label>
                  <p className="meta">
                    {item.occurredOn === null ? null : (
                      <span className="mono">{item.occurredOn}　</span>
                    )}
                    {item.summary}
                  </p>
                  <input type="hidden" name={`topic_${item.issueId}`} value={item.headline} />
                  <input type="hidden" name={`context_${item.issueId}`} value={item.summary} />
                  {/* AI が分類したカテゴリを初期選択にする。defaultValue が無いとブラウザが
                      先頭の選択肢（＝速報）を選んでしまい、全候補が同じカテゴリになる。 */}
                  <select
                    className="selectmini"
                    name={`categoryId_${item.issueId}`}
                    aria-label="カテゴリ"
                    defaultValue={item.categoryId ?? ""}
                  >
                    {item.categoryId === null ? <option value="">カテゴリを選ぶ</option> : null}
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {t(category.name, "ja")}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
          {/* 主操作（まとめ生成）と副操作（バックグラウンド）を横並びにしない。縦に積んで
              主/副の関係と、副操作の説明の対応を見えるようにする。 */}
          <div className="genactions">
            <button className="btn btn--primary" type="submit">
              ✨ 選択した話題をまとめて生成
            </button>
            <div className="genactions-alt">
              <button
                className="btn btn--ghost btn--sm"
                type="submit"
                name="mode"
                value="background"
              >
                バックグラウンドで生成
              </button>
              <p className="hint">
                件数が多いときはこちら。サーバ側で 1 件ずつ処理するので、このタブを閉じてよい
                （進行状況は<a href="/jobs">生成ジョブ</a>、終了時は通知が飛ぶ）。
              </p>
            </div>
          </div>
        </form>
      )}
    </>
  );
}
