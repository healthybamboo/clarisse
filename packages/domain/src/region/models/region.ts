import type { I18nText, Locale } from "@clarisse/i18n";

/**
 * 配信リージョン（国など）。
 * @property code ISO 3166-1 alpha-2 等の地域コード（例: "JP"）。
 * @property name 表示名（{@link I18nText}）。
 * @property defaultLocale その地域の既定ロケール。
 */
export interface Region {
  code: string;
  name: I18nText;
  defaultLocale: Locale;
}
