import { isTerminalState } from "../../../application/jobs/generationJobState.ts";
import { ReviewVerdict } from "../../../application/review/articleReview.ts";
import type { GenerationJobDetail } from "../../../application/usecases/generationJob/getGenerationJobDetail.ts";
import { JobStatePill } from "./components/JobStatePill.tsx";
import { GENERATION_JOB_KIND_LABELS } from "./domainLabels.ts";
import { formatDateTime } from "./formatDateTime.ts";
import { PageHead } from "./layout/PageHead.tsx";
import styles from "./ui.module.css";

/**
 * 成果物 1 件の状態を表す pill。
 *
 * 「作れたか」だけでなく**意見マップまで揃っているか**を出す。意見マップが無い記事は各媒体の
 * 報じ方という裏付けを欠くので、そのまま公開してよい記事ではない——一覧で見分けられる必要がある。
 * @param props.item - 表示する成果物（記録）。
 * @returns 状態を表す pill の React 要素。
 */
function ItemStatePill({ item }: { item: GenerationJobDetail["items"][number]["item"] }) {
  if (item.issueId === null) {
    return (
      <span className="pill pill--failed">
        <span className="dot" />
        生成失敗
      </span>
    );
  }
  if (!item.opinionGenerated) {
    return (
      <span className="pill pill--pending">
        <span className="dot" />
        意見マップなし
      </span>
    );
  }
  return (
    <span className="pill pill--published">
      <span className="dot" />
      生成済み
    </span>
  );
}

/**
 * 審査の機械チェックの内訳（項目ごとの合否）。
 *
 * **通った項目も出す。** 判定と点数、それに落ちた項目の指摘だけでは「何が確かめられたうえでの
 * 合格なのか」が運用から見えず、審査が効いているのかどうかを確かめようがない。落ちた項目は
 * 理由を添え、点数に関わらず不合格になる項目（`fatal`）はそれと分かるようにする。
 * @param props.checks - 機械チェックの内訳。審査していない・記録が無いなら `null`。
 * @returns 内訳リストの React 要素。内訳が無ければ `null`。
 */
function ReviewChecks({
  checks,
}: {
  checks: GenerationJobDetail["items"][number]["item"]["reviewChecks"];
}) {
  if (checks === null || checks.length === 0) return null;
  return (
    <ul className={styles.reviewChecks}>
      {checks.map((check) => (
        <li key={check.key} className={check.passed ? styles.checkPassed : styles.checkFailed}>
          <span aria-hidden="true">{check.passed ? "✓" : "✕"}</span> {check.label}
          {check.passed || !check.fatal ? "" : "（必須）"}
          {check.detail === null ? "" : `: ${check.detail}`}
        </li>
      ))}
    </ul>
  );
}

/**
 * 生成ジョブの詳細ページ。そのジョブが作った記事を 1 件ずつ並べる。
 *
 * 一覧では「何件中何件」と 1 行要約しか出せず、**何が作られたのか・どれが失敗したのか**が追えなかった。
 * ここでは記録した成果物をそのまま並べ、記事の編集画面へ直接飛べるようにする。
 * @param props.detail - 表示するジョブと成果物（{@link GenerationJobDetail}）。
 * @returns ジョブ詳細ページの React 要素。
 */
export function JobDetailPage({ detail }: { detail: GenerationJobDetail }) {
  const { job, items } = detail;
  const created = items.filter((entry) => entry.item.issueId !== null).length;
  const withOpinion = items.filter((entry) => entry.item.opinionGenerated).length;

  return (
    <>
      <PageHead
        title={GENERATION_JOB_KIND_LABELS[job.kind]}
        description={job.label}
        actions={
          <>
            {isTerminalState(job.state) ? null : (
              <form method="post" action={`/jobs/${job.id}/cancel`}>
                <button className="btn btn--ghost" type="submit">
                  中止
                </button>
              </form>
            )}
            {isTerminalState(job.state) ? null : (
              <a className="btn btn--ghost" href={`/jobs/${job.id}`}>
                ⟳ 更新
              </a>
            )}
            <a className="btn btn--ghost" href="/jobs">
              ← 生成ジョブ
            </a>
          </>
        }
      />

      <div className={styles.settingsStack}>
        <section className="panel">
          <div className="panel-h">
            <h2>実行の結果</h2>
            <span className="r">
              <JobStatePill state={job.state} />
            </span>
          </div>
          <div className="panel-b">
            <div className={styles.metaLine}>
              <span className="muted">要約</span>
              <span>{job.summary ?? "—"}</span>
            </div>
            {job.error === null ? null : (
              <div className={`${styles.metaLine} ${styles.metaMultiline}`}>
                <span className="muted">失敗理由</span>
                <span role="status" className={styles.reasonText}>
                  {job.error}
                </span>
              </div>
            )}
            <div className={styles.metaLine}>
              <span className="muted">進捗</span>
              <span className="mono">
                {job.done} / {job.total}
              </span>
            </div>
            <div className={styles.metaLine}>
              <span className="muted">積んだ時刻</span>
              <span className="mono">{formatDateTime(job.createdAt)}</span>
            </div>
            <div className={styles.metaLine}>
              <span className="muted">開始 / 終了</span>
              <span className="mono">
                {formatDateTime(job.startedAt)} / {formatDateTime(job.finishedAt)}
              </span>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-h">
            <h2>作られた記事</h2>
            <span className="r">
              {created} 件 / 意見マップ {withOpinion} 件
              {isTerminalState(job.state) ? "" : `（実行中 ${job.done} / ${job.total}）`}
            </span>
          </div>
          <div className="panel-b flush scroll-x">
            <table className="table">
              <thead>
                <tr>
                  <th>主題 / 記事</th>
                  <th>状態</th>
                  <th>意見マップ</th>
                  <th>審査</th>
                  <th>備考</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className={styles.emptyRow}>
                      {isTerminalState(job.state)
                        ? "このジョブの成果物は記録されていません（記録を残す前に実行されたジョブです）。"
                        : "まだ 1 件も出来上がっていません。1 件できるたびにここへ並びます（「⟳ 更新」で読み直せます）。"}
                    </td>
                  </tr>
                ) : (
                  items.map((entry) => (
                    <tr key={entry.item.id}>
                      <td>
                        {entry.item.issueId === null || entry.title === null ? (
                          <span className="ttl">{entry.item.topic}</span>
                        ) : (
                          <a className="ttl" href={`/issues/${entry.item.issueId}/edit`}>
                            {entry.title}
                          </a>
                        )}
                        <div className="sub">{entry.item.topic}</div>
                      </td>
                      <td>
                        <ItemStatePill item={entry.item} />
                      </td>
                      <td className="mono muted">
                        {entry.item.opinionGenerated
                          ? `立場 ${entry.item.opinionStanceCount} 件`
                          : "—"}
                      </td>
                      <td className={styles.jobOutcome}>
                        {entry.item.reviewVerdict === null ? (
                          <span className="muted">—</span>
                        ) : (
                          <>
                            <span
                              className={`pill ${
                                entry.item.reviewVerdict === ReviewVerdict.Passed
                                  ? "pill--published"
                                  : "pill--pending"
                              }`}
                            >
                              <span className="dot" />
                              {entry.item.reviewVerdict === ReviewVerdict.Passed ? "合格" : "保留"}
                              {entry.item.reviewScore === null ? "" : ` ${entry.item.reviewScore}`}
                            </span>
                            {entry.item.published ? <div className="sub">公開済み</div> : null}
                            <ReviewChecks checks={entry.item.reviewChecks} />
                          </>
                        )}
                      </td>
                      <td className={styles.jobOutcome}>
                        {entry.item.reviewNotes === null ? null : (
                          <div className={styles.reviewNotes}>{entry.item.reviewNotes}</div>
                        )}
                        {entry.item.error ?? entry.item.opinionError ?? (
                          <span className="muted">—</span>
                        )}
                        {entry.item.issueId !== null && entry.title === null ? (
                          <div className="sub">記事は削除されています</div>
                        ) : null}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
