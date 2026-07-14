import { InvalidValueError } from "./invalidValueError";

/**
 * 不正な文字列から {@link Slug} を生成しようとしたときに送出されるエラー。
 *
 * {@link InvalidValueError} を継承する（`Error` を直接継承しない）。
 */
export class InvalidSlugError extends InvalidValueError {
  /**
   * @param value - 受理できなかった入力値。
   */
  constructor(value: unknown) {
    super(`invalid slug: ${JSON.stringify(value)}`, value);
  }
}
