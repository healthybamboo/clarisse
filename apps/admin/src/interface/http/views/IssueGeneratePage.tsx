import type { Category } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { supportsEffort } from "../../../application/usecases/aiSettings/aiEffort.ts";
import type { AiSettings } from "../../../application/usecases/aiSettings/aiSettings.ts";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { AI_EFFORT_LABELS, AI_PROVIDER_LABELS } from "./domainLabels.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * AI 生成フォームのプリフィル値（平坦な文字列。zod スキーマのフィールドと 1:1）。
 * @property id - 採番済みの Issue ID（hidden で保持）。
 * @property categoryId - カテゴリ ID。
 * @property topic - 生成したい主題。
 * @property context - 補足情報。
 * @property causeCount - 原因ノードの件数。
 * @property futureCount - 未来ノードの件数。
 */
export interface IssueGenerateFormValues {
  id: string;
  categoryId: string;
  topic: string;
  context: string;
  causeCount: number;
  futureCount: number;
}

/**
 * AI にイシューの下書きを書かせるページ。
 *
 * 生成結果は必ず**下書き**として保存し、そのまま因果マップタブへ送る（人が確認してから公開する）。
 * @param props.values - フォームの初期値（{@link IssueGenerateFormValues}）。
 * @param props.categories - カテゴリ選択肢。
 * @param props.countOptions - 件数セレクトの選択肢。
 * @param props.settings - 使用するプロバイダとモデル（設定画面で選んだもの）。
 * @param props.error - 直前の失敗理由（任意）。
 * @returns 生成ページの React 要素。
 */
export function IssueGeneratePage({
  values,
  categories,
  countOptions,
  settings,
  error,
}: {
  values: IssueGenerateFormValues;
  categories: readonly Category[];
  countOptions: readonly number[];
  settings: AiSettings;
  error?: string;
}) {
  return (
    <>
      <PageHead
        title="AI でイシューを作る"
        description="主題を渡すと、因果マップ（原因 → 注目 → 未来）込みの下書きを AI が書く。生成物は下書きとして保存され、そのまま因果マップタブで確認・修正できる。"
        actions={
          <a className="btn btn--ghost" href="/issues">
            ← 一覧へ
          </a>
        }
      />

      <FlashMessage error={error} />

      <form method="post" action="/issues/generate">
        <input type="hidden" name="id" value={values.id} />
        <div className="grid2">
          <div className="panel">
            <div className="panel-b">
              <div className="field">
                <label htmlFor="topic">主題</label>
                <textarea
                  className="textarea"
                  id="topic"
                  name="topic"
                  defaultValue={values.topic}
                  placeholder="円が1ドル160円を突破した"
                  required
                />
                <div className="hint">
                  ニュースの出来事を 1 文で。これが注目ノード（見出し）になる。
                </div>
              </div>
              <div className="field">
                <label htmlFor="context">補足コンテキスト</label>
                <textarea
                  className="textarea"
                  id="context"
                  name="context"
                  defaultValue={values.context}
                  placeholder="日米の金利差が背景。日銀は利上げに慎重。"
                />
                <div className="hint">既知の事実や見てほしい観点があれば書く。空でもよい。</div>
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
              <div className="frow">
                <div className="field">
                  <label htmlFor="causeCount">原因の数</label>
                  <select
                    className="select"
                    id="causeCount"
                    name="causeCount"
                    defaultValue={values.causeCount}
                  >
                    {countOptions.map((count) => (
                      <option key={count} value={count}>
                        {count}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="futureCount">未来の数</label>
                  <select
                    className="select"
                    id="futureCount"
                    name="futureCount"
                    defaultValue={values.futureCount}
                  >
                    {countOptions.map((count) => (
                      <option key={count} value={count}>
                        {count}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field hint">
                最上位のノード数。AI はここからさらに 1
                段だけ子ノード（原因の原因・波及）を足すことがある。
              </div>
              <hr className="hr" />
              <div className="field hint">
                {AI_PROVIDER_LABELS[settings.provider]} /{" "}
                <code className="mono">{settings.model}</code>
                {supportsEffort(settings.provider, settings.model)
                  ? ` / 思考の深さ ${AI_EFFORT_LABELS[settings.effort]}`
                  : null}
                （<a href="/settings/ai">AI 設定</a>
                で変更）
                <br />
                生成には十数秒〜1 分ほどかかる。
              </div>
            </div>
          </div>
        </div>

        {/* 送信ボタンを横に 2 つ並べない。主操作を独立させ、バックグラウンドは説明付きの
            控えめな副操作として下に置く（別導線の「手動で作る」は左に離す）。 */}
        <div className={styles.generateActions}>
          <a className="btn btn--ghost btn--sm" href="/issues/new">
            手動で作る
          </a>
          <div className="genactions">
            <button className="btn btn--primary" type="submit">
              下書きを生成する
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
                待てないときはこちら。サーバ側で処理を続けるのでこのタブを閉じてよい（進行状況は
                <a href="/jobs">生成ジョブ</a>、終了時は通知が飛ぶ）。
              </p>
            </div>
          </div>
        </div>
      </form>
    </>
  );
}
