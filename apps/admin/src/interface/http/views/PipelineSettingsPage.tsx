import {
  PASSING_SCORE_OPTIONS,
  type PipelineSettings,
} from "../../../application/pipeline/pipelineSettings.ts";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { formatDateTimeWithZone } from "./formatDateTime.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * 自動運用（審査 → 公開）の設定ページ。
 *
 * 生成した記事を審査し、基準を満たしたものだけを自動で公開する。**自動公開は既定でオフ**なので、
 * オンにするのは明示的な操作になる（この画面を保存しない限り、記事が人の目を通らずに出ることはない）。
 * @param props.settings - いまの設定（{@link PipelineSettings}）。
 * @param props.flash - 直前の操作結果メッセージ。
 * @param props.error - 直前の失敗理由。
 * @returns 設定ページの React 要素。
 */
export function PipelineSettingsPage({
  settings,
  flash,
  error,
}: {
  settings: PipelineSettings;
  flash?: string;
  error?: string;
}) {
  return (
    <>
      <PageHead
        title="自動運用"
        description="生成した記事を審査し、基準を満たしたものを自動で公開する。審査の結果は生成ジョブの詳細で 1 本ずつ確認できる。"
        actions={
          <a className="btn btn--ghost" href="/jobs">
            生成ジョブを見る →
          </a>
        }
      />

      <FlashMessage flash={flash} error={error} />

      <div className={styles.settingsStack}>
        <form method="post" action="/settings/pipeline" className="panel">
          <div className="panel-h">
            <h2>審査と公開</h2>
            <span className="r">
              {settings.autoPublish ? (
                <span className="pill pill--published">
                  <span className="dot" />
                  自動公開 オン
                </span>
              ) : (
                <span className="pill pill--draft">
                  <span className="dot" />
                  自動公開 オフ
                </span>
              )}
            </span>
          </div>
          <div className="panel-b">
            <div className={styles.checkList}>
              <label className="tcheck">
                <input
                  type="checkbox"
                  name="autoPublish"
                  value="on"
                  defaultChecked={settings.autoPublish}
                />
                <span>
                  <b>審査に合格した記事を自動で公開する</b>
                  <div className="hint">
                    公開ステータスにしたうえで配信まで行う（＝実サイトに出る）。オフのあいだは判定と
                    指摘を記録するだけで、公開は人が行う。
                  </div>
                </span>
              </label>
            </div>

            <div className="field">
              <label htmlFor="passingScore">合格点</label>
              <select
                className="select"
                id="passingScore"
                name="passingScore"
                defaultValue={settings.passingScore}
              >
                {PASSING_SCORE_OPTIONS.map((score) => (
                  <option key={score} value={score}>
                    {score} 点以上
                  </option>
                ))}
              </select>
              <div className="hint">
                AI
                の採点がこの点数以上なら合格。ただし出典が無い・出典リンクが切れている・立場がそろっていない・中心の説明が空のいずれかに
                当たる記事は、点数によらず不合格になる。
              </div>
            </div>

            <div className={styles.formActions}>
              <button className="btn btn--primary" type="submit">
                保存
              </button>
            </div>
          </div>
        </form>

        <section className="panel">
          <div className="panel-h">
            <h2>審査のしくみ</h2>
            <span className="r">最終保存 {formatDateTimeWithZone(settings.updatedAt)}</span>
          </div>
          <div className="panel-b">
            <div className={styles.metaLine}>
              <span className="muted">機械チェック</span>
              <span>
                出典の有無・リンクの到達性・立場の数・中心の説明（不合格なら点数によらず保留）
              </span>
            </div>
            <div className={styles.metaLine}>
              <span className="muted">AI 採点</span>
              <span>事実の整合・因果の妥当性・中立性・日本語の質（0–100 点）</span>
            </div>
            <div className={styles.metaLine}>
              <span className="muted">不合格のとき</span>
              <span>下書きのまま保留し、指摘を生成ジョブの詳細に残す</span>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
