/**
 * 通知設定が受け入れられないときのエラー。
 *
 * 形（zod）では弾けない「Webhook URL が Google Chat の宛先でない」「宛先が未登録」を表す。
 * interface 層はこれを捕まえて設定画面へ差し戻す。
 */
export class NotificationValidationError extends Error {
  /**
   * @param message - 画面に出す理由。
   */
  constructor(message: string) {
    super(message);
    this.name = "NotificationValidationError";
  }
}
