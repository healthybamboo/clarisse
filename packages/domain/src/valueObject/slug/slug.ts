import { ValueObjectBase } from "../../kernel";
import { InvalidSlugError } from "./invalidSlugError";

/**
 * URL 用の一意な slug を表す値オブジェクト。
 *
 * 許可形は英小文字・数字・ハイフン区切り（`^[a-z0-9]+(?:-[a-z0-9]+)*$`）。先頭/末尾ハイフン・
 * 連続ハイフン・大文字・空文字は不正。`isValid()` で許可形を検証し、これを保持する
 * エンティティ（{@link Category} 等）の `isValid()` から再帰的に呼ばれる。
 */
export class Slug extends ValueObjectBase {
  /** 保持する生の文字列。 */
  readonly value: string;

  private static readonly PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  /**
   * 検証せずに包む。妥当性は {@link isValid} で確認する（再帰的検証のため構築は失敗しない）。
   * 境界で確実に弾きたい場合は {@link of} を使う。
   * @param value - slug 候補の文字列。
   */
  constructor(value: string) {
    super();
    this.value = value;
  }

  /**
   * 許可形に合致するかを判定する。
   * @returns 許可形に合致すれば `true`。
   */
  isValid(): boolean {
    return Slug.PATTERN.test(this.value);
  }

  /**
   * 検証済みの {@link Slug} を生成する（不正なら送出）。
   * @param value - slug 候補の文字列。
   * @returns 検証済みの {@link Slug}。
   * @throws {InvalidSlugError} 許可形に合致しない場合。
   */
  static of(value: string): Slug {
    const slug = new Slug(value);
    if (!slug.isValid()) {
      throw new InvalidSlugError(value);
    }
    return slug;
  }

  /**
   * 保持する文字列を返す。
   * @returns slug の文字列表現。
   */
  toString(): string {
    return this.value;
  }
}
