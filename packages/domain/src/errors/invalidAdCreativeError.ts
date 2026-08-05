import { InvalidValueError } from "./invalidValueError";

/**
 * 直販バナーの素材として受理できない値を渡されたときに送出するエラー。
 */
export class InvalidAdCreativeError extends InvalidValueError {
  /**
   * @param message - 何が受理できなかったか。
   * @param value - 受理できなかった入力値。
   */
  constructor(message: string, value: unknown) {
    super(message, value);
  }
}
