/**
 * publish の閉包不変条件（参照先が公開済み）を満たさないときに送出されるエラー。
 *
 * D1 は「公開済みの参照的に閉じた部分集合」でなければならない。公開しようとする Issue が参照する
 * 共有マスタ（Category 等）が未公開なら、dangling reference を防ぐため publish を拒否する。
 * @property reasons - 閉包を破っている理由（未公開の参照など）の一覧。
 */
export class PublishClosureError extends Error {
  readonly reasons: readonly string[];

  /**
   * @param reasons - 閉包を破っている理由の一覧。
   */
  constructor(reasons: readonly string[]) {
    super(`publish closure violated: ${reasons.join("; ")}`);
    this.name = "PublishClosureError";
    this.reasons = reasons;
  }
}
