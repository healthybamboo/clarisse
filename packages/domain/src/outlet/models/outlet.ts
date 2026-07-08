import type { I18nText } from "@clarisse/i18n";

/**
 * 報道媒体（アウトレット）。
 * @property id 一意な ID。
 * @property slug URL 用の一意な slug。
 * @property name 媒体名（{@link I18nText}）。
 * @property typeLabel 媒体種別ラベル（{@link I18nText}）。
 * @property domain 媒体のドメイン。
 * @property logoUrl ロゴ画像 URL。
 */
export interface Outlet {
  id: string;
  slug: string;
  name: I18nText;
  typeLabel?: I18nText | null;
  domain?: string | null;
  logoUrl?: string | null;
}
