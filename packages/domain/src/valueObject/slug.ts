// slug は値オブジェクト的な不変条件を持つ（URL 用の一意識別子）。
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * slug が許可形（英小文字・数字・ハイフン区切り、前後や連続ハイフン無し）か判定する。
 * @param value - 検証する文字列。
 * @returns 妥当なら `true`。
 * @example isValidSlug("yen-breaks-160") // true
 * @example isValidSlug("Yen_160") // false
 */
export function isValidSlug(value: string): boolean {
  return SLUG_RE.test(value);
}
