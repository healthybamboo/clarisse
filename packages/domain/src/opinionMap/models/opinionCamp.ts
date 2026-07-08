import type { I18nText } from "@clarisse/i18n";

/**
 * 意見マップ上の陣営（camp）。
 * @property id 一意な ID。
 * @property opinionMapId 所属意見マップの ID。
 * @property code 陣営コード。
 * @property label 陣営ラベル（{@link I18nText}）。
 * @property color 陣営の色。
 * @property axisSide 軸のどちら側か（-1 / 0 / 1 など）。
 * @property outletCount 所属媒体数。
 * @property sortOrder 表示順。
 */
export interface OpinionCamp {
  id: string;
  opinionMapId: string;
  code?: string | null;
  label?: I18nText | null;
  color?: string | null;
  axisSide?: number | null;
  outletCount?: number | null;
  sortOrder?: number | null;
}
