/**
 * 入稿されたヒーロー画像が受け付け条件（形式・サイズ）を満たさないときのエラー。
 *
 * interface 層はこれを 400 / フラッシュ表示に使う。理由はそのまま利用者に見せる日本語文。
 */
export class HeroImageValidationError extends Error {
  /**
   * @param message - 利用者に見せる却下理由。
   */
  constructor(message: string) {
    super(message);
    this.name = "HeroImageValidationError";
  }
}
