import type { I18nText } from "@clarisse/i18n";

/**
 * ニュースの「出来事」= 1 つの因果マップ／意見マップの起点（配信投影）。
 * @property id 一意な ID（UUID）。
 * @property slug URL 用の一意な slug。
 * @property categoryId 所属カテゴリの ID。
 * @property title 見出し（{@link I18nText}）。
 * @property summary 要約（{@link I18nText}・任意）。
 * @property heroUrl ヒーロー画像 URL。
 * @property isBreaking 速報フラグ。
 * @property publishedAt 公開時刻（ISO 8601, UTC）。
 * @property updatedAt 最終更新時刻（ISO 8601, UTC）。
 */
export interface Issue {
  id: string;
  slug: string;
  categoryId: string;
  title: I18nText;
  summary?: I18nText | null;
  heroUrl?: string | null;
  isBreaking: boolean;
  publishedAt: string;
  updatedAt: string;
}
