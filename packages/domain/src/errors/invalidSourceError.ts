import { InvalidValueError } from "./invalidValueError";

/**
 * 不正な出典（{@link Source}）を構築しようとしたときに送出されるエラー。
 *
 * 媒体名・見出しの空、URL が http(s) でない、要点(EN) の空などで送出する。
 * @property value - 受理できなかった入力値（部分的なパラメータ）。
 */
export class InvalidSourceError extends InvalidValueError {
  /**
   * @param reason - 不正の理由（人間可読）。
   * @param value - 受理できなかった入力値。
   */
  constructor(reason: string, value: unknown) {
    super(`invalid source: ${reason}`, value);
  }
}
