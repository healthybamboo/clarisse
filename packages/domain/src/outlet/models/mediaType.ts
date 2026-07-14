// 媒体の種別。ラベルは表示解決（i18n）側で持ち、概念は言語非依存の enum で扱う。
// 値は永続化・配信で使う安定した文字列。

/**
 * 媒体（{@link Outlet}）の種別。
 *
 * 新聞 / 通信社 / 研究所 / 団体 / 当局 / 速報 に対応する言語非依存の値。表示ラベルは
 * i18n 側で解決し、ここでは概念（キー）だけを持つ。
 */
export enum MediaType {
  Newspaper = "NEWSPAPER",
  WireService = "WIRE_SERVICE",
  Institute = "INSTITUTE",
  Organization = "ORGANIZATION",
  Authority = "AUTHORITY",
  Breaking = "BREAKING",
}
