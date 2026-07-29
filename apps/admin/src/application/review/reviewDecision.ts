import { type ReviewCheck, ReviewVerdict } from "./articleReview.ts";
import { hasFatalFailure } from "./mechanicalChecks.ts";

/**
 * 機械チェックと採点から合否を決める（純粋関数）。
 *
 * **致命的な項目に 1 つでも落ちていれば、点数がいくつでも不合格**にする。出典が無い・リンクが
 * 切れているといった欠陥は、文章がどれだけ良くても記事として成立していないため——AI の高い点で
 * 覆せてはいけない。
 * @param checks - 機械チェックの結果。
 * @param score - 総合点（0–100）。
 * @param passingScore - 合格とみなす最低点（0–100）。
 * @returns 判定（{@link ReviewVerdict}）。
 */
export function decideVerdict(
  checks: readonly ReviewCheck[],
  score: number,
  passingScore: number,
): ReviewVerdict {
  if (hasFatalFailure(checks)) return ReviewVerdict.Held;
  return score >= passingScore ? ReviewVerdict.Passed : ReviewVerdict.Held;
}

/**
 * AI の採点が使えなかったときに、機械チェックだけから点数を出す（純粋関数）。
 *
 * AI が使えない状況（キー未設定・障害）で全件を不合格にすると運用が止まる。満たした項目の割合を
 * 点数にして、**合格点しだいでは通るが、致命的な欠陥があれば {@link decideVerdict} が落とす**形にする。
 * @param checks - 機械チェックの結果。
 * @returns 0–100 の点数。項目が無ければ 0。
 */
export function scoreFromChecksOnly(checks: readonly ReviewCheck[]): number {
  if (checks.length === 0) return 0;
  const passed = checks.filter((check) => check.passed).length;
  return Math.round((passed / checks.length) * 100);
}
