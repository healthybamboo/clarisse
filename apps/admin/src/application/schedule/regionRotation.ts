// 定期生成でカテゴリごとに「どの地域のニュースを探すか」を決める純粋関数。
// 地域 × カテゴリの総当たりにはしない: 取得は 1 組につき web 検索 1 回なので、総当たりにすると
// 呼び出し回数が地域数の倍だけ増える。カテゴリの並びに地域を順に当てれば、呼び出し回数を増やさずに
// 1 回の実行が地域を横断する。

/**
 * カテゴリごとに使う地域の添字を割り当てる（純粋関数）。
 *
 * カテゴリの並びに地域を順ぐりに当てる。並びは固定なので、`rotation` を回ごとにずらして
 * **同じカテゴリがいつも同じ地域に張り付かない**ようにする（そうしないと「経済はいつも日本、
 * テクノロジーはいつも米国」のような偏りが恒久化する）。
 * @param categoryCount - 割り当て先のカテゴリ数。
 * @param regionCount - 地域の数。
 * @param rotation - 回ごとにずらす量（実行時刻などから導く非負整数）。
 * @returns カテゴリと同じ並びの地域添字。地域が 0 件、またはカテゴリが 0 件なら空配列。
 */
export function assignRegions(
  categoryCount: number,
  regionCount: number,
  rotation: number,
): number[] {
  if (categoryCount <= 0 || regionCount <= 0) return [];
  const offset = ((Math.trunc(rotation) % regionCount) + regionCount) % regionCount;
  return Array.from({ length: categoryCount }, (_, index) => (index + offset) % regionCount);
}

/**
 * 実行時刻から回ごとのずらし量を導く（純粋関数）。
 *
 * 乱数を使わない——同じ時刻なら同じ割り当てになる方が、記録から「なぜこの回はこの地域を引いたか」を
 * 追える。1 時間ごとに 1 つ進むので、どの間隔で回しても連続する実行では割り当てが変わる。
 * @param triggeredAtIso - この回の予定時刻（ISO 8601 UTC）。
 * @returns 非負のずらし量。時刻として読めなければ `0`。
 */
export function rotationOf(triggeredAtIso: string): number {
  const at = new Date(triggeredAtIso).getTime();
  if (Number.isNaN(at)) return 0;
  return Math.floor(at / (60 * 60 * 1000));
}
