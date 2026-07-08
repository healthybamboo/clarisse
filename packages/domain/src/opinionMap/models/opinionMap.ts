import type { I18nText } from "@clarisse/i18n";

/**
 * あるノード×リージョンの意見マップ（対立軸）。
 * @property id 一意な ID。
 * @property nodeId 対象ノードの ID。
 * @property regionCode 対象リージョンのコード。
 * @property axisTitle 軸のタイトル（{@link I18nText}）。
 * @property axisLeftLabel 軸の左ラベル（{@link I18nText}）。
 * @property axisRightLabel 軸の右ラベル（{@link I18nText}）。
 * @property summary 要約（{@link I18nText}）。
 */
export interface OpinionMap {
  id: string;
  nodeId: string;
  regionCode: string;
  axisTitle?: I18nText | null;
  axisLeftLabel?: I18nText | null;
  axisRightLabel?: I18nText | null;
  summary?: I18nText | null;
}
