import type { I18nText } from "@clarisse/i18n";

/**
 * ある媒体の、その意見マップにおけるフレーミング（見出し・立ち位置）。
 * @property id 一意な ID。
 * @property opinionMapId 所属意見マップの ID。
 * @property outletId 媒体の ID。
 * @property campId 所属陣営の ID。
 * @property campColor 陣営の色。
 * @property headline 見出し（{@link I18nText}）。
 * @property quote 引用（{@link I18nText}）。
 * @property badgeLabel バッジラベル（{@link I18nText}）。
 * @property axisPosition 軸上の位置（-100..100 等）。
 * @property articleId 紐づく記事の ID。
 * @property externalUrl 外部 URL。
 */
export interface Framing {
  id: string;
  opinionMapId: string;
  outletId: string;
  campId?: string | null;
  campColor?: string | null;
  headline?: I18nText | null;
  quote?: I18nText | null;
  badgeLabel?: I18nText | null;
  axisPosition?: number | null;
  articleId?: string | null;
  externalUrl?: string | null;
}
