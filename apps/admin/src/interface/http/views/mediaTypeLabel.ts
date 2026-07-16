import { MediaType } from "@clarisse/domain";

// admin UI は日本語運用。MediaType（言語非依存の enum）を編集画面で選ぶための日本語ラベル。表示専用の
// 対応表なので interface 層（ビュー）に置く（ドメインには持ち込まない）。

/**
 * 媒体種別（{@link MediaType}）の日本語表示ラベル。編集フォームの選択肢・一覧表示に使う。
 */
export const MEDIA_TYPE_LABELS: Readonly<Record<MediaType, string>> = {
  [MediaType.Newspaper]: "新聞",
  [MediaType.WireService]: "通信社",
  [MediaType.Institute]: "研究所",
  [MediaType.Organization]: "団体",
  [MediaType.Authority]: "当局",
  [MediaType.Breaking]: "速報",
};

/**
 * 種別選択肢（値と日本語ラベルの組）。フォームの `<select>` を描くための順序付き配列。
 */
export const MEDIA_TYPE_OPTIONS: ReadonlyArray<{ value: MediaType; label: string }> = Object.values(
  MediaType,
).map((value) => ({ value, label: MEDIA_TYPE_LABELS[value] }));
