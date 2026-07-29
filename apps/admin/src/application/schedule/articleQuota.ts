// 「1 回で作る本数」をカテゴリへ割り振る純粋関数。定期生成は**カテゴリを横断して**まんべんなく
// 作りたいので、割り切れないぶんは先頭のカテゴリから 1 本ずつ足す（合計は必ず目標本数に一致する）。

/**
 * 目標本数をカテゴリ数で分け合う（純粋関数）。
 *
 * 例: 目標 25 本・カテゴリ 11 件 → `[3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2]`（合計 25）。
 * カテゴリ数が目標本数より多い場合、余ったカテゴリの割当は 0 になる（その回は AI を呼ばない）。
 * @param targetCount - 1 回の実行で作りたい総本数（0 以下なら全カテゴリ 0）。
 * @param categoryCount - 割り振る先のカテゴリ数。
 * @returns カテゴリごとの割当本数（カテゴリと同じ並び）。カテゴリが 0 件なら空配列。
 */
export function distributeArticleQuota(targetCount: number, categoryCount: number): number[] {
  if (categoryCount <= 0) return [];
  const total = Math.max(0, Math.trunc(targetCount));
  const base = Math.floor(total / categoryCount);
  const remainder = total % categoryCount;
  return Array.from({ length: categoryCount }, (_, index) => (index < remainder ? base + 1 : base));
}
