import { RegionCode } from "@clarisse/domain";

// admin UI は日本語運用。RegionCode（言語非依存の enum）を編集画面で選ぶための日本語ラベル。表示専用の
// 対応表なので interface 層（ビュー）に置く（ドメインには持ち込まない）。

/**
 * 配信リージョン（{@link RegionCode}）の日本語表示ラベル。媒体フォームの選択肢に使う。
 */
export const REGION_CODE_LABELS: Readonly<Record<RegionCode, string>> = {
  [RegionCode.International]: "国際（英語圏グローバル・全対象に表示）",
  [RegionCode.Japan]: "日本（日系ドメスティック・日本読者にだけ表示）",
  [RegionCode.UnitedStates]: "米国（米ローカル・米国読者にだけ表示）",
};

/**
 * リージョン選択肢（値と日本語ラベルの組）。フォームの `<select>` を描くための順序付き配列。
 * 既定（INTL）を先頭にする。
 */
export const REGION_CODE_OPTIONS: ReadonlyArray<{ value: RegionCode; label: string }> = [
  RegionCode.International,
  RegionCode.Japan,
  RegionCode.UnitedStates,
].map((value) => ({ value, label: REGION_CODE_LABELS[value] }));
