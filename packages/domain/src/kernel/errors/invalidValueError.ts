// ドメインの値検証エラーの基底。各値オブジェクトの Invalid*Error はこれを継承する
// （Error を直接継承しない）。これにより「不正な値」由来のエラーをまとめて捕捉できる。

/**
 * 不正な値をドメインオブジェクトへ変換しようとしたときに送出されるエラーの基底クラス。
 *
 * 具体的なエラー（`InvalidSlugError` など）はこれを継承し、値オブジェクトごとに 1 ファイルで
 * 定義する。`Error` を直接継承させず本クラスを 1 枚噛ませることで、値検証エラーを型で束ねる。
 * @property value - 受理できなかった入力値。
 */
export abstract class InvalidValueError extends Error {
  readonly value: unknown;

  /**
   * @param message - エラーメッセージ。
   * @param value - 受理できなかった入力値。
   */
  constructor(message: string, value: unknown) {
    super(message);
    this.name = new.target.name;
    this.value = value;
  }
}
