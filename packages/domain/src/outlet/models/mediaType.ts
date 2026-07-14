// 媒体の種別。ラベルは表示解決（i18n）側で持ち、概念は言語非依存の値ユニオンで扱う。

/**
 * 媒体（{@link Outlet}）の種別。
 *
 * 新聞 / 通信社 / 研究所 / 団体 / 当局 / 速報 に対応する言語非依存の値。表示ラベルは
 * i18n 側で解決し、ここでは概念（キー）だけを持つ。
 */
export const MediaType = {
  Newspaper: "NEWSPAPER",
  WireService: "WIRE_SERVICE",
  Institute: "INSTITUTE",
  Organization: "ORGANIZATION",
  Authority: "AUTHORITY",
  Breaking: "BREAKING",
} as const;

/**
 * {@link MediaType} の値ユニオン。
 */
export type MediaType = (typeof MediaType)[keyof typeof MediaType];
