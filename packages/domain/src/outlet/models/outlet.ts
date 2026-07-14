import type { I18nText } from "@clarisse/i18n";
import type { PublishStatus, Slug } from "../../valueObject";
import type { MediaType } from "./mediaType";

/**
 * 報道ソース（媒体）。例: くらし新報。
 *
 * Stance / Article から参照される共有マスタ。参照される前に公開されている必要がある
 * （公開の閉包）。媒体ロスターは配信国ごとにスコープされうる（{@link Region} 参照）。
 * @property id - 一意な ID（UUID 文字列）。
 * @property slug - URL 用の一意な {@link Slug}。
 * @property name - 表示名（{@link I18nText}）。
 * @property type - 媒体の種別（{@link MediaType}）。
 * @property status - 公開状態（{@link PublishStatus}）。
 */
export interface Outlet {
  id: string;
  slug: Slug;
  name: I18nText;
  type: MediaType;
  status: PublishStatus;
}
