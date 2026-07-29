import type { GenerationSchedule } from "../../../application/schedule/generationSchedule.ts";
import {
  SCHEDULE_INTERVAL_HOURS,
  SCHEDULE_MINUTES,
} from "../../../application/schedule/scheduleFrequency.ts";
import { SCHEDULE_TIME_ZONES } from "../../../application/schedule/scheduleTimeZone.ts";
import type { ScheduleRunPage } from "../../../application/usecases/schedule/getScheduleRuns.ts";
import { ARTICLES_PER_RUN_OPTIONS } from "../schemas/scheduleInput.schema.ts";
import { FlashMessage } from "./components/FlashMessage.tsx";
import {
  SCHEDULE_FREQUENCY_OPTIONS,
  SCHEDULE_OUTCOME_LABELS,
  SCHEDULE_OUTCOME_PILL,
} from "./domainLabels.ts";
import { formatDateTimeWithZone as formatDateTime } from "./formatDateTime.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/** 時刻の「時」の選択肢（0–23）。 */
const HOUR_OPTIONS: readonly number[] = Array.from({ length: 24 }, (_, hour) => hour);

/**
 * 稼働状態バッジ（実行中 / 停止中 / 起動口が未設定）。
 * @param props.schedule - いまのスケジュール設定。
 * @param props.tickerReady - 起動口の共有シークレットが設定されていれば `true`。
 * @returns 状態を表す pill の React 要素。
 */
function ScheduleStatus({
  schedule,
  tickerReady,
}: {
  schedule: GenerationSchedule;
  tickerReady: boolean;
}) {
  if (!schedule.enabled) {
    return (
      <span className="pill pill--draft">
        <span className="dot" />
        停止中
      </span>
    );
  }
  if (!tickerReady) {
    return (
      <span className="pill pill--pending">
        <span className="dot" />
        有効だが起動口が未設定
      </span>
    );
  }
  return (
    <span className="pill pill--published">
      <span className="dot" />
      稼働中（次回 {formatDateTime(schedule.nextRunAt)}）
    </span>
  );
}

/**
 * スケジュール設定ページ。トレンドからの記事生成を定期実行するための設定をまとめて扱う。
 *
 * **cron 式は書かせない**: 「毎日 3:00」「6 時間ごと」のように選ぶだけで、admin が次回実行時刻へ
 * 変換して持つ。実際に叩きに来るのは k8s の CronJob（数分おきのティッカー）で、cron 式は manifest に
 * 固定してある——だから**この画面を保存するだけで実行タイミングを変えられる**（デプロイ不要）。
 * @param props.schedule - いまのスケジュール設定（{@link GenerationSchedule}）。
 * @param props.runs - 実行記録の 1 ページぶん（{@link ScheduleRunPage}）。
 * @param props.tickerReady - 起動口の共有シークレット（`CLARISSE_SCHEDULE_TOKEN`）が設定済みなら `true`。
 * @param props.flash - 直前の操作結果メッセージ。
 * @param props.error - 直前の失敗理由。
 * @returns 設定ページの React 要素。
 */
export function ScheduleSettingsPage({
  schedule,
  runs,
  tickerReady,
  flash,
  error,
}: {
  schedule: GenerationSchedule;
  runs: ScheduleRunPage;
  tickerReady: boolean;
  flash?: string;
  error?: string;
}) {
  return (
    <>
      <PageHead
        title="スケジュール設定"
        description="トレンドから記事を作るバッチを定期実行する。cron 式は書かず、ここで選んだ内容から次回の実行時刻が決まる。"
        actions={
          <a className="btn btn--ghost" href="/jobs">
            生成ジョブを見る →
          </a>
        }
      />

      <FlashMessage flash={flash} error={error} />

      {tickerReady ? null : (
        <div className="error" role="alert">
          <code className="mono">CLARISSE_SCHEDULE_TOKEN</code>{" "}
          が未設定のため、定期実行の起動口が閉じています（設定は保存できますが、実行は起きません）。
          admin の環境変数に共有シークレットを入れ、k8s の CronJob
          にも同じ値を渡して再起動してください。
        </div>
      )}

      <div className={styles.settingsStack}>
        <form method="post" action="/settings/schedule" className="panel">
          <div className="panel-h">
            <h2>実行タイミング</h2>
            <span className="r">
              <ScheduleStatus schedule={schedule} tickerReady={tickerReady} />
            </span>
          </div>
          <div className="panel-b">
            <div className={styles.checkList}>
              <label className="tcheck">
                <input
                  type="checkbox"
                  name="enabled"
                  value="on"
                  defaultChecked={schedule.enabled}
                />
                <span>
                  <b>定期生成を有効にする</b>
                  <div className="hint">
                    外すと設定を残したまま実行だけ止められる（次回の予定も消える）。
                  </div>
                </span>
              </label>
            </div>

            <div className="field">
              <label htmlFor="frequency">頻度</label>
              <select
                className="select"
                id="frequency"
                name="frequency"
                defaultValue={schedule.frequency}
              >
                {SCHEDULE_FREQUENCY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <div className="hint">
                「毎日」は下の時刻に 1 回。「時間ごと」は現地の 0 時を基点に等間隔で回る（例: 6
                時間ごと ＝ 0:00 / 6:00 / 12:00 / 18:00）。
              </div>
            </div>

            <div className="field">
              <label htmlFor="runHour">実行する時刻（毎日のとき）</label>
              <div className="frow">
                <select
                  className="select"
                  id="runHour"
                  name="runHour"
                  defaultValue={schedule.runHour}
                >
                  {HOUR_OPTIONS.map((hour) => (
                    <option key={hour} value={hour}>
                      {String(hour).padStart(2, "0")} 時
                    </option>
                  ))}
                </select>
                <select
                  className="select"
                  id="runMinute"
                  name="runMinute"
                  defaultValue={schedule.runMinute}
                  aria-label="実行する分"
                >
                  {SCHEDULE_MINUTES.map((minute) => (
                    <option key={minute} value={minute}>
                      {String(minute).padStart(2, "0")} 分
                    </option>
                  ))}
                </select>
              </div>
              <div className="hint">
                分は「時間ごと」のときにも使う（例: 30 分 ＝ 6:30 / 12:30 …）。
              </div>
            </div>

            <div className="field">
              <label htmlFor="intervalHours">間隔（時間ごとのとき）</label>
              <select
                className="select"
                id="intervalHours"
                name="intervalHours"
                defaultValue={schedule.intervalHours}
              >
                {SCHEDULE_INTERVAL_HOURS.map((hours) => (
                  <option key={hours} value={hours}>
                    {hours} 時間ごと（1 日 {24 / hours} 回）
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="timeZone">タイムゾーン</label>
              <select
                className="select"
                id="timeZone"
                name="timeZone"
                defaultValue={schedule.timeZone}
              >
                {SCHEDULE_TIME_ZONES.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
              <div className="hint">
                上で選んだ時刻をこの地域の現地時間として解釈する（保存・表示は UTC）。
              </div>
            </div>

            <div className="field">
              <label htmlFor="articlesPerRun">1 回で作る本数</label>
              <select
                className="select"
                id="articlesPerRun"
                name="articlesPerRun"
                defaultValue={schedule.articlesPerRun}
              >
                {ARTICLES_PER_RUN_OPTIONS.map((count) => (
                  <option key={count} value={count}>
                    {count} 本
                  </option>
                ))}
              </select>
              <div className="hint">
                公開中のカテゴリへ均等に割り振る。1 日 100 本を目安にするなら「6 時間ごと × 25
                本」。多いほど 1 回の実行が長くなる（生成は 1 本ずつ直列）。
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
            <h2>実行の記録</h2>
            <span className="r">
              次回 {formatDateTime(schedule.nextRunAt)}・全 {runs.total} 件
            </span>
          </div>
          <div className="panel-b flush scroll-x">
            <table className="table">
              <thead>
                <tr>
                  <th>起動</th>
                  <th>結果</th>
                  <th>積んだ本数</th>
                  <th>生成ジョブ</th>
                  <th>理由</th>
                </tr>
              </thead>
              <tbody>
                {runs.runs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className={styles.emptyRow}>
                      まだ実行されていません。有効にすると、次回の予定時刻から記録が並びます。
                    </td>
                  </tr>
                ) : (
                  runs.runs.map((run) => (
                    <tr key={run.id}>
                      <td className="mono muted">{formatDateTime(run.ranAt)}</td>
                      <td>
                        <span className={`pill ${SCHEDULE_OUTCOME_PILL[run.outcome]}`}>
                          <span className="dot" />
                          {SCHEDULE_OUTCOME_LABELS[run.outcome]}
                        </span>
                      </td>
                      <td className="mono muted">{run.queuedCount}</td>
                      <td>
                        {run.jobId === null ? (
                          <span className="muted">—</span>
                        ) : (
                          <a href={`/jobs/${run.jobId}`}>見る →</a>
                        )}
                      </td>
                      <td className={styles.jobOutcome}>
                        {run.error ?? <span className="muted">—</span>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {runs.hasPrev || runs.hasNext ? (
            <div className="panel-b">
              <div className={styles.formActions}>
                {runs.hasPrev ? (
                  <a className="btn btn--ghost" href={`/settings/schedule?page=${runs.page - 1}`}>
                    ← 新しい
                  </a>
                ) : null}
                {runs.hasNext ? (
                  <a className="btn btn--ghost" href={`/settings/schedule?page=${runs.page + 1}`}>
                    古い →
                  </a>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </>
  );
}
