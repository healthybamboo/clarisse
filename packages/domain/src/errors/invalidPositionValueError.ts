import { InvalidValueError } from "./invalidValueError";

/**
 * 不正な値から {@link PositionValue} を生成しようとしたときに送出されるエラー。
 *
 * {@link InvalidValueError} を継承する（`Error` を直接継承しない）。
 */
export class InvalidPositionValueError extends InvalidValueError {
  /**
   * @param value - 受理できなかった入力値。
   */
  constructor(value: unknown) {
    super(`invalid position value (want -1.0..+1.0): ${String(value)}`, value);
  }
}
