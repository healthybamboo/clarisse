import type { CausalMapViolation, Issue } from "@clarisse/domain";

/**
 * ドメイン不変条件を満たさない Issue を保存しようとしたときに送出されるエラー。
 *
 * `Issue.isValid()` が偽のときにユースケースが投げる。因果マップの違反理由（{@link CausalMapViolation}）を
 * 保持するので、interface 層はこれを 400 / フラッシュ表示に使える。
 * @property violations - 因果マップの不変条件違反（{@link Issue} の `causalMap.validate()`）。
 */
export class IssueValidationError extends Error {
  readonly violations: readonly CausalMapViolation[];

  /**
   * @param issue - 検証に失敗した {@link Issue}。
   */
  constructor(issue: Issue) {
    const violations = issue.causalMap.validate();
    const detail = violations.map((v) => v.code).join(", ") || "invalid fields";
    super(`invalid issue ${issue.id}: ${detail}`);
    this.name = "IssueValidationError";
    this.violations = violations;
  }
}
