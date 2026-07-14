import type { I18nText } from "@clarisse/i18n";
import type { PublishStatus, Slug } from "../../valueObject";

/**
 * 記事カテゴリ（経済 / 海外 / テクノロジー 等）。
 *
 * Topic(=Issue) から参照される共有マスタ。参照される前に公開されている必要がある
 * （公開の閉包 → 配信キャッシュには公開済みの行だけが写る）。
 * @property id - 一意な ID（UUID 文字列）。
 * @property slug - URL 用の一意な {@link Slug}。
 * @property name - 表示名（{@link I18nText}）。
 * @property colorToken - テーマのカラートークン名（配色の唯一の定義はテーマ側）。
 * @property status - 公開状態（{@link PublishStatus}）。
 */
export interface Category {
  id: string;
  slug: Slug;
  name: I18nText;
  colorToken: string;
  status: PublishStatus;
}
