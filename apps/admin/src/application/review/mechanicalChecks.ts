import type { ReviewCheck } from "./articleReview.ts";

/**
 * 機械チェックにかける記事の姿（審査に必要な数だけを取り出したもの）。
 *
 * ドメインオブジェクトをそのまま渡さないのは、チェックを**純粋関数**に保ってテストしやすくするため。
 * @property sourceCount - 因果マップ全体の出典数。
 * @property brokenSourceCount - 到達できなかった（リンク切れの）出典数。
 * @property causeCount - 原因ノードの数。
 * @property futureCount - 未来ノードの数。
 * @property focalDescriptionLength - 焦点ノードの説明の文字数（日本語）。
 * @property stanceCount - 意見マップで採用できた立場の数。
 */
export interface ReviewSubject {
  sourceCount: number;
  brokenSourceCount: number;
  causeCount: number;
  futureCount: number;
  focalDescriptionLength: number;
  stanceCount: number;
}

/** 「対立が見える」と言うために最低限ほしい立場の数。1 件では並べても対比にならない。 */
const MIN_STANCES = 2;
/** 記事として最低限ほしい原因の数。 */
const MIN_CAUSES = 2;
/** 記事として最低限ほしい未来の数。 */
const MIN_FUTURES = 1;

/**
 * 見れば分かる欠陥を機械的に判定する（純粋関数）。
 *
 * AI の採点に任せず**ここで確実に落とす**。リンク切れや出典ゼロは読めば分かる欠陥で、
 * 採点のゆらぎに委ねてよいものではないため。`fatal` な項目が 1 つでも落ちれば、点数に関わらず不合格。
 * @param subject - 判定に使う記事の姿（{@link ReviewSubject}）。
 * @returns 全項目の結果（{@link ReviewCheck}）。項目の並びは固定。
 */
export function runMechanicalChecks(subject: ReviewSubject): ReviewCheck[] {
  return [
    {
      key: "sources",
      label: "出典がある",
      passed: subject.sourceCount > 0,
      fatal: true,
      detail: subject.sourceCount > 0 ? null : "因果マップに出典が 1 件もありません",
    },
    {
      key: "brokenSources",
      label: "出典リンクが生きている",
      passed: subject.brokenSourceCount === 0,
      fatal: true,
      detail:
        subject.brokenSourceCount === 0
          ? null
          : `到達できない出典が ${subject.brokenSourceCount} 件あります`,
    },
    {
      key: "stances",
      label: "意見マップに立場がそろっている",
      passed: subject.stanceCount >= MIN_STANCES,
      fatal: true,
      detail:
        subject.stanceCount >= MIN_STANCES
          ? null
          : `立場が ${subject.stanceCount} 件しかなく、報じ方の違いを示せません`,
    },
    {
      key: "focalDescription",
      label: "中心の事象に説明がある",
      passed: subject.focalDescriptionLength > 0,
      fatal: true,
      detail: subject.focalDescriptionLength > 0 ? null : "中心の事象の説明が空です",
    },
    {
      key: "causes",
      label: "原因が複数ある",
      passed: subject.causeCount >= MIN_CAUSES,
      fatal: false,
      detail: subject.causeCount >= MIN_CAUSES ? null : `原因が ${subject.causeCount} 件です`,
    },
    {
      key: "futures",
      label: "この先の見通しがある",
      passed: subject.futureCount >= MIN_FUTURES,
      fatal: false,
      detail: subject.futureCount >= MIN_FUTURES ? null : "この先の見通しがありません",
    },
  ];
}

/**
 * 致命的な項目に落ちたものがあるかを判定する（純粋関数）。
 * @param checks - 機械チェックの結果。
 * @returns 1 つでも `fatal` な項目に落ちていれば `true`。
 */
export function hasFatalFailure(checks: readonly ReviewCheck[]): boolean {
  return checks.some((check) => check.fatal && !check.passed);
}

/**
 * 落ちた項目の理由を人が読む 1 段落にまとめる（純粋関数）。
 * @param checks - 機械チェックの結果。
 * @returns 「・理由」を改行で並べた文字列。すべて満たしていれば空文字。
 */
export function describeFailedChecks(checks: readonly ReviewCheck[]): string {
  return checks
    .filter((check) => !check.passed)
    .map((check) => `・${check.label}: ${check.detail ?? "満たしていません"}`)
    .join("\n");
}
