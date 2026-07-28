import type { EventGraph, EventGraphViolation } from "@clarisse/domain";

/**
 * 不変条件を満たさない事象グラフを保存しようとしたときに送出されるエラー。
 *
 * `EventGraph.isValid()` が偽のときにユースケースが投げる（自己ループ・重複リンク・循環など）。
 * 違反理由（{@link EventGraphViolation}）を保持するので、interface 層は 400 / フラッシュ表示に使える。
 * @property violations - 事象グラフの不変条件違反（`EventGraph.validate()` の結果）。
 */
export class EventGraphValidationError extends Error {
  readonly violations: readonly EventGraphViolation[];

  /**
   * @param graph - 検証に失敗した {@link EventGraph}。
   */
  constructor(graph: EventGraph) {
    const violations = graph.validate();
    const detail = violations.map((violation) => violation.code).join(", ") || "invalid graph";
    super(`因果グラフの不変条件に反します: ${detail}`);
    this.name = "EventGraphValidationError";
    this.violations = violations;
  }
}
