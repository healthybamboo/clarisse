// 現在時刻を採る契約。`new Date()` を各所で直接呼ぶとユースケースが非決定になりテストで固定できない
// ため、{@link import("./idGenerator.ts").IdGenerator} と同じ流儀でポートとして切り出す。
// 実装は infrastructure（SystemClock）。DI トークンは TOKENS.CLOCK。

/**
 * 現在時刻を発行する契約。
 */
export interface Clock {
  /**
   * いまの時刻を返す。
   * @returns 現在時刻（ISO 8601 UTC。例 `2026-07-29T10:00:00.000Z`）。
   */
  nowIso(): string;
}
