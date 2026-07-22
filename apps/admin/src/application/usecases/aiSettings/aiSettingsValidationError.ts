/**
 * AI 設定が受け入れられないときのエラー。
 *
 * 形（zod）では弾けない「鍵が入っていない」「カタログに無いモデル」を表す。interface 層は
 * これを捕まえて設定画面へ差し戻す。
 */
export class AiSettingsValidationError extends Error {
  /**
   * @param message - 画面に出す理由。
   */
  constructor(message: string) {
    super(message);
    this.name = "AiSettingsValidationError";
  }
}
