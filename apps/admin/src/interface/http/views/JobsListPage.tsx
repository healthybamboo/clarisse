import type { GenerationJob } from "../../../application/jobs/generationJob.ts";
import { isTerminalState } from "../../../application/jobs/generationJobState.ts";
import { FlashMessage } from "./components/FlashMessage.tsx";
import { JobStatePill } from "./components/JobStatePill.tsx";
import { GENERATION_JOB_KIND_LABELS } from "./domainLabels.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * ISO 8601 の時刻を admin 表示用（`YYYY-MM-DD HH:mm`）に整える。
 * @param iso - ISO 8601 UTC の時刻。未設定なら `null`。
 * @returns 整形済み文字列。未設定なら `—`。
 */
function formatDateTime(iso: string | null): string {
  if (iso === null) return "—";
  return iso.replace("T", " ").slice(0, 16);
}

/**
 * 進捗の割合（0–100）を求める。
 * @param job - 対象ジョブ。
 * @returns 百分率。総数が 0 なら 0。
 */
function progressPercent(job: GenerationJob): number {
  if (job.total <= 0) return 0;
  return Math.min(100, Math.round((job.done / job.total) * 100));
}

/**
 * バックグラウンド生成ジョブの一覧ページ。
 *
 * 「実行中のものが今どこまで進んでいるか」と「直近の結果（要約・失敗理由）」を 1 画面で見せる。
 * admin は静的 SSR（クライアント JS を出さない）ので自動更新はしない ——実行中のジョブがあるときは
 * 見出しに「更新」導線を出して、編集者が能動的に読み直せるようにする。
 * @param props.jobs - 表示するジョブ（新しい順）。
 * @param props.flash - 直前の操作結果メッセージ（任意）。
 * @param props.error - 直前の失敗理由（任意）。
 * @returns ジョブ一覧ページの React 要素。
 */
export function JobsListPage({
  jobs,
  flash,
  error,
}: {
  jobs: readonly GenerationJob[];
  flash?: string;
  error?: string;
}) {
  const active = jobs.filter((job) => !isTerminalState(job.state)).length;
  return (
    <>
      <PageHead
        title="生成ジョブ"
        description="「バックグラウンドで生成」で積んだ AI 生成の実行状況。サーバ側で 1 件ずつ順番に処理するので、このタブを閉じても処理は続きます。終わると通知（Webhook）が飛びます。"
        actions={
          <a className="btn btn--ghost" href="/jobs">
            ⟳ 更新
          </a>
        }
      />

      <FlashMessage flash={flash} error={error} />

      <div className="panel">
        <div className="panel-h">
          <h2>直近のジョブ</h2>
          <span className="r">
            {active > 0 ? `実行待ち・実行中 ${active} 件 / ` : ""}
            {jobs.length} 件
          </span>
        </div>
        <div className="panel-b flush scroll-x">
          <table className="table">
            <thead>
              <tr>
                <th>ジョブ</th>
                <th>状態</th>
                <th>進捗</th>
                <th>結果</th>
                <th>時刻</th>
              </tr>
            </thead>
            <tbody>
              {jobs.length === 0 ? (
                <tr>
                  <td colSpan={5} className={styles.emptyRow}>
                    まだジョブがありません。「AI
                    で作る」「トレンドから作る」「意見マップ」の各画面で
                    「バックグラウンドで生成」を選ぶと、ここに並びます。
                  </td>
                </tr>
              ) : (
                jobs.map((job) => (
                  <tr key={job.id}>
                    <td>
                      <span className="ttl">{GENERATION_JOB_KIND_LABELS[job.kind]}</span>
                      <div className="sub">{job.label}</div>
                    </td>
                    <td>
                      <JobStatePill state={job.state} />
                    </td>
                    <td>
                      <div className={styles.jobProgress}>
                        <span className="mono muted">
                          {job.done} / {job.total}
                        </span>
                        <span className={styles.jobProgressTrack}>
                          <span
                            className={styles.jobProgressFill}
                            style={{ width: `${progressPercent(job)}%` }}
                          />
                        </span>
                      </div>
                    </td>
                    <td className={styles.jobOutcome}>
                      {job.summary === null ? <span className="muted">—</span> : job.summary}
                      {job.error === null ? null : (
                        <div className="sub" role="status">
                          {job.error}
                        </div>
                      )}
                    </td>
                    <td className="mono muted">
                      {formatDateTime(job.createdAt)}
                      <div className="sub">終了 {formatDateTime(job.finishedAt)}</div>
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
