// ジョブの状態と、許される状態遷移（純粋関数）。DB に永続化する値なので文字列は安定させる。

/**
 * バックグラウンド生成ジョブの状態。
 *
 * 値は永続化（`generation_jobs.state`）に載る安定した文字列。
 */
export enum GenerationJobState {
  /** 積まれたがまだ走っていない（待機）。 */
  Queued = "queued",
  /** 実行中。 */
  Running = "running",
  /** 最後まで走り切った（一部の項目が失敗していても完了扱い）。 */
  Succeeded = "succeeded",
  /** 実行できずに終わった（例外・プロセス再起動での中断）。 */
  Failed = "failed",
  /** API のレート上限に当たったので途中で安全に停止した。 */
  RateLimited = "rate_limited",
}

/**
 * これ以上変化しない終了状態の集合。
 */
const TERMINAL_STATES: ReadonlySet<GenerationJobState> = new Set([
  GenerationJobState.Succeeded,
  GenerationJobState.Failed,
  GenerationJobState.RateLimited,
]);

/**
 * 状態ごとに遷移できる次の状態。
 *
 * 待機 → 実行中 → 完了 / 失敗 / 上限停止 の一方向だけを許す。待機から直接失敗になれるのは、
 * 走る前に取り消し・中断（プロセス再起動）が起きうるため。
 */
const ALLOWED_TRANSITIONS: Readonly<Record<GenerationJobState, readonly GenerationJobState[]>> = {
  [GenerationJobState.Queued]: [GenerationJobState.Running, GenerationJobState.Failed],
  [GenerationJobState.Running]: [
    GenerationJobState.Succeeded,
    GenerationJobState.Failed,
    GenerationJobState.RateLimited,
  ],
  [GenerationJobState.Succeeded]: [],
  [GenerationJobState.Failed]: [],
  [GenerationJobState.RateLimited]: [],
};

/**
 * 終了状態（もう変化しない）かを判定する。
 * @param state - 判定する状態。
 * @returns 完了・失敗・上限停止のいずれかなら `true`。
 */
export function isTerminalState(state: GenerationJobState): boolean {
  return TERMINAL_STATES.has(state);
}

/**
 * 状態遷移が許されるかを判定する（純粋関数）。
 *
 * 同じ状態への遷移は許さない（進捗更新は状態を変えずに行うため）。
 * @param from - 現在の状態。
 * @param to - 遷移先の状態。
 * @returns 許される遷移なら `true`。
 */
export function canTransition(from: GenerationJobState, to: GenerationJobState): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
