import { InvalidValueError } from "./invalidValueError";

/**
 * 不正な値から {@link Weight} を生成しようとしたときに送出されるエラー。
 *
 * {@link InvalidValueError} を継承する（`Error` を直接継承しない）。
 */
export class InvalidWeightError extends InvalidValueError {
  /**
   * @param value - 受理できなかった入力値。
   */
  constructor(value: unknown) {
    super(`invalid weight (want 0.0-1.0): ${String(value)}`, value);
  }
}
