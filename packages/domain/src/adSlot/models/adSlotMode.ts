// 広告枠に何を出すか。既定は AdSense で、直販の広告主が付いたときだけ差し替える。

/**
 * 広告枠の表示モード。
 *
 * - `AdSense` … Google AdSense に任せる（既定）
 * - `Direct` … 直販バナーを出す（{@link AdCreative} が要る）
 * - `Off` … 何も出さない
 */
export enum AdSlotMode {
  AdSense = "ADSENSE",
  Direct = "DIRECT",
  Off = "OFF",
}
