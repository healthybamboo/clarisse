import { InvalidImageCreditError } from "../../errors";
import { ValueObjectBase } from "../../kernel";

/**
 * 借りてきた画像の出所（クレジット）。
 *
 * 記事の画像は自前で撮ったものではなく、**各媒体の報道記事の代表画像を借りている**。誰の画像かを
 * 示さずに載せるわけにはいかないので、画像を持つなら出所も持つ。表示側はこれを画像に添えて出す。
 *
 * `outlet` は媒体名（外部の実在媒体。原文ママ）、`url` は借用元の記事 URL。ID を持たない値
 * オブジェクトなので {@link ValueObjectBase} を継承する。
 */
export class ImageCredit extends ValueObjectBase {
  /** 媒体名（例 `"Reuters"`）。 */
  readonly outlet: string;
  /** 借用元の記事 URL（http/https）。 */
  readonly url: string;

  /**
   * 検証せずに包む。妥当性は {@link isValid} で確認する（再帰的検証のため構築は失敗しない）。
   * 境界で確実に弾きたい場合は {@link of} を使う。
   * @param params - 生成パラメータ。
   * @param params.outlet - 媒体名。
   * @param params.url - 借用元の記事 URL（http/https）。
   */
  constructor(params: { outlet: string; url: string }) {
    super();
    this.outlet = params.outlet;
    this.url = params.url;
  }

  /**
   * 媒体名が非空で、URL が http/https の絶対 URL かを判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return this.outlet.length > 0 && ImageCredit.isHttpUrl(this.url);
  }

  /**
   * 文字列が http/https の絶対 URL かを判定する。
   * @param value - 判定対象の文字列。
   * @returns http/https の絶対 URL なら `true`。
   */
  private static isHttpUrl(value: string): boolean {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }

  /**
   * 検証済みの {@link ImageCredit} を生成する（不正なら送出）。
   * @param params - 生成パラメータ（{@link ImageCredit} のコンストラクタと同じ）。
   * @returns 検証済みの {@link ImageCredit}。
   * @throws {InvalidImageCreditError} 媒体名が空、または URL が http/https でない場合。
   */
  static of(params: { outlet: string; url: string }): ImageCredit {
    const credit = new ImageCredit(params);
    if (!credit.isValid()) {
      throw new InvalidImageCreditError("outlet must be non-empty and url must be http(s)", params);
    }
    return credit;
  }
}
