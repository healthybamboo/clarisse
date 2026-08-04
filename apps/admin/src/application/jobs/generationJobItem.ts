// 生成ジョブが作った成果物 1 件ぶんの記録。admin の運用概念（D1 へは写さない）なので
// @clarisse/domain には置かない（GenerationJob と同じ扱い）。
import type { ReviewCheck, ReviewVerdict } from "../review/articleReview.ts";

/**
 * 生成ジョブが処理した項目 1 件の記録。
 *
 * ジョブ行（`GenerationJob`）は「何件中何件」と 1 行要約しか持たないため、**そのジョブが何を作ったか**を
 * 後から辿れない。1 記事 = 1 行として残すことで、ジョブ詳細で成果物を一覧でき、失敗した主題や
 * 意見マップの欠けもその場で分かる。
 *
 * 記録は決着時にまとめて書く（実行中に 1 件ずつ書かないのは、進捗はジョブ行の `done` が担うため）。
 * @property id - 記録の ID（UUID 文字列）。
 * @property jobId - どのジョブの成果物か。
 * @property position - ジョブ内での処理順（0 始まり）。一覧の並び順に使う。
 * @property topic - 生成を試みた主題。
 * @property issueId - 作成できた issue の ID。作れなかったなら `null`。
 * @property error - 生成の失敗理由。成功したなら `null`。
 * @property opinionGenerated - 意見マップまで作れたなら `true`。
 * @property opinionStanceCount - 採用できた立場の数（登録媒体に一致し、出典リンクが生きているもの）。
 * @property opinionError - 意見マップを作れなかった理由。作れたなら `null`。
 * @property reviewScore - 審査の総合点（0–100）。審査していなければ `null`。
 * @property reviewVerdict - 審査の判定（{@link ReviewVerdict}）。審査していなければ `null`。
 * @property reviewNotes - 審査の指摘（人が読む）。審査していなければ `null`。
 * @property reviewChecks - 機械チェックの内訳（{@link ReviewCheck}）。**通った項目も残す**——
 *   `reviewNotes` は落ちた項目しか書かないので、それだけでは「何が確かめられたのか」が追えない。
 *   審査していなければ `null`。
 * @property published - 審査に通ってこのパイプラインが自動公開したなら `true`。
 */
export interface GenerationJobItem {
  id: string;
  jobId: string;
  position: number;
  topic: string;
  issueId: string | null;
  error: string | null;
  opinionGenerated: boolean;
  opinionStanceCount: number;
  opinionError: string | null;
  reviewScore: number | null;
  reviewVerdict: ReviewVerdict | null;
  reviewNotes: string | null;
  reviewChecks: ReviewCheck[] | null;
  published: boolean;
}
