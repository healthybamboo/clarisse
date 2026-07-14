import { InvalidValueError } from "./invalidValueError";

/**
 * 不正な値から {@link Confidence} を生成しようとしたときに送出されるエラー。
 *
 * {@link InvalidValueError} を継承する（`Error` を直接継承しない）。
 */
export class InvalidConfidenceError extends InvalidValueError {
  /**
   * @param value - 受理できなかった入力値。
   */
  constructor(value: unknown) {
    super(`invalid confidence (want integer 0-100): ${String(value)}`, value);
  }
}
