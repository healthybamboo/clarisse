// i18n テキストは D1 上では JSON 文字列 {"en":"…","ja":"…"} として保存される。
// ドメインではなく「国ごとの表示解決」という汎用プリミティブ。表示時に t() で解決する。
export type Locale = "en" | "ja";

export interface I18nText {
  en: string;
  ja: string;
}

/**
 * i18n 値を 1 ロケールの文字列へ解決する。
 *
 * JSON 文字列（D1 の行）でも {@link I18nText} でも受け取れる。
 * @param value - {@link I18nText} または `{"en":…,"ja":…}` JSON 文字列。
 * @param locale - 目的ロケール。`en` → 先頭の順にフォールバックする。
 * @returns 解決した文字列。解決できなければ空文字。
 */
export function t(value: unknown, locale: Locale = "en"): string {
  if (value == null) return "";
  const obj = typeof value === "string" ? tryParse(value) : (value as Record<string, unknown>);
  if (obj && typeof obj === "object") {
    const rec = obj as Record<string, string>;
    return rec[locale] ?? rec.en ?? Object.values(rec)[0] ?? "";
  }
  return typeof value === "string" ? value : "";
}

/**
 * {@link I18nText} を D1 保存用の JSON 文字列へ畳む。
 * @param text - 保存する多言語テキスト。
 * @returns `{"en":…,"ja":…}` のキー順が安定した JSON 文字列。
 */
export function packI18n(text: I18nText): string {
  return JSON.stringify({ en: text.en, ja: text.ja });
}

/**
 * D1 の JSON 文字列を {@link I18nText} へ展開する。
 *
 * 欠けたロケールは補完する（`ja` 欠落時は `en` を流用）。素の（非 JSON）文字列は en/ja 両方に入れる。
 * @param value - `{"en":…,"ja":…}` の JSON 文字列、または素の文字列。
 * @returns 解決済みの {@link I18nText}。入力が空なら `null`。
 */
export function parseI18n(value: string | null | undefined): I18nText | null {
  if (value == null) return null;
  const parsed = tryParse(value);
  if (parsed && typeof parsed === "object") {
    const rec = parsed as Record<string, string>;
    const en = rec.en ?? rec.ja ?? "";
    const ja = rec.ja ?? rec.en ?? "";
    return { en, ja };
  }
  return { en: value, ja: value };
}

function tryParse(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
