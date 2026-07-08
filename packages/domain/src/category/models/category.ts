import type { I18nText } from "@clarisse/i18n";

/**
 * 記事カテゴリ（経済・政治…）。
 * @property id 一意な ID。
 * @property slug URL 用の一意な slug（例: "business"）。
 * @property name 表示名（{@link I18nText}）。
 * @property colorToken テーマトークン名（例: "--cat-econ"）。
 * @property sortOrder 表示順。
 */
export interface Category {
  id: string;
  slug: string;
  name: I18nText;
  colorToken?: string | null;
  sortOrder?: number | null;
}
