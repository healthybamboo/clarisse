import type { OpinionMap, OpinionMapViolation } from "@clarisse/domain";

/**
 * ドメイン不変条件を満たさない意見マップを保存しようとしたときに送出されるエラー。
 *
 * `OpinionMap.isValid()` が偽のときにユースケースが投げる。違反理由（{@link OpinionMapViolation}）を
 * 保持するので、interface 層はこれを 400 / フラッシュ表示に使える。
 * @property violations - 意見マップの不変条件違反（{@link OpinionMap} の `validate()`）。
 */
export class OpinionMapValidationError extends Error {
  readonly violations: readonly OpinionMapViolation[];

  /**
   * @param opinionMap - 検証に失敗した {@link OpinionMap}。
   */
  constructor(opinionMap: OpinionMap) {
    const violations = opinionMap.validate();
    const detail = violations.map((v) => v.code).join(", ") || "invalid fields";
    super(`invalid opinion map ${opinionMap.id}: ${detail}`);
    this.name = "OpinionMapValidationError";
    this.violations = violations;
  }
}
