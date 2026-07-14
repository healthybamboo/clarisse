// 配信国/地域コード。表示国ごとにスコープする軸。値は永続化・クエリで使う安定した文字列。
// 対象国が増えたらここに明示的に追加する（カタログの仕組み自体は汎用）。

/**
 * 配信国/地域コード。
 *
 * - `UnitedStates` … 米国（`US`）
 * - `Japan` … 日本（`JP`）
 * - `International` … 国際（`INTL`。EN ファーストの既定スコープ）
 */
export enum RegionCode {
  UnitedStates = "US",
  Japan = "JP",
  International = "INTL",
}
