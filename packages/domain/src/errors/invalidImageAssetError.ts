import { InvalidValueError } from "./invalidValueError";

/**
 * 不正な画像資産（{@link ImageAsset}）を構築しようとしたときに送出されるエラー。
 *
 * URL が http(s) でない、被写体・分野が空、クレジットが要るのに文言が無い場合に送出する。
 * @property value - 受理できなかった入力値。
 */
export class InvalidImageAssetError extends InvalidValueError {
  /**
   * @param reason - 不正の理由（人間可読）。
   * @param value - 受理できなかった入力値。
   */
  constructor(reason: string, value: unknown) {
    super(`invalid image asset: ${reason}`, value);
  }
}
