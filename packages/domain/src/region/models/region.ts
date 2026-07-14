import type { I18nText } from "@clarisse/i18n";

/**
 * 配信対象の国/地域カタログ。
 *
 * 媒体ロスターや意見フレーミングを国別にスコープするための軸（例: `US` / `JP` / `INTL`）。
 * 因果の骨格はグローバルだが、`opinion_*` 系はこの region で切り替える。表示は単一 D1 を
 * クエリ時のフィルタで振り分ける（国ごとに DB を分けない）。
 * @property id - 一意な ID（UUID 文字列）。
 * @property code - 地域コード（`US` / `JP` / `INTL` など。表示や絞り込みのキー）。
 * @property name - 表示名（{@link I18nText}）。
 */
export interface Region {
  id: string;
  code: string;
  name: I18nText;
}
