// 特定ドメインに属さない汎用 VO。URL に使う slug の許可形をここで一元的に担保する。
// 純粋・無 I/O（domain の purity 制約を守る）。

/**
 * 不正な文字列から {@link slug} を生成しようとしたときに送出されるエラー。
 * @property value - 受理できなかった入力値。
 */
export class InvalidSlugError extends Error {
  readonly value: string;

  /**
   * @param value - 受理できなかった入力値。
   */
  constructor(value: string) {
    super(`invalid slug: ${JSON.stringify(value)}`);
    this.name = "InvalidSlugError";
    this.value = value;
  }
}

/**
 * URL 用の一意な slug を表す値オブジェクト。
 *
 * 実体は文字列だが、{@link slug} を通して生成した検証済みの値だけがこの型を名乗れる
 * （branded type）。許可形は英小文字・数字・ハイフン区切り。
 */
export type Slug = string & { readonly __brand: "Slug" };

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * 文字列が slug の許可形に合致するか判定する。
 *
 * 許可形は `^[a-z0-9]+(?:-[a-z0-9]+)*$`。大文字・空文字・先頭/末尾ハイフン・連続ハイフンは不正。
 * @param value - 判定対象の文字列。
 * @returns 許可形に合致すれば `true`。
 */
export function isValidSlug(value: string): boolean {
  return SLUG_PATTERN.test(value);
}

/**
 * 文字列を検証して {@link Slug} へ変換する。
 * @param value - slug 候補の文字列。
 * @returns 検証済みの {@link Slug}。
 * @throws {InvalidSlugError} 許可形に合致しない場合。
 */
export function slug(value: string): Slug {
  if (!isValidSlug(value)) {
    throw new InvalidSlugError(value);
  }
  return value as Slug;
}
