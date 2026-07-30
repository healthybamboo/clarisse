// 意見マップのピン（媒体の立場）を、ラベルが重ならない段（レーン）へ割り振る。
//
// もとは配列の並び順で上下 2 段に交互配置していたが、**横位置を見ていない**ので、近い位置の立場が
// 同じ段に来ると媒体名が重なった。ここでは横の近さだけを見て段を決める。

/**
 * ラベルが重ならないために必要な横の間隔（軸幅に対する %）。
 *
 * 媒体名の表示幅は CSS 側で上限を掛けている（`.name` の `max-width` ＋ 省略記号）ので、この一定値で
 * 足りる。上限を外すと長い媒体名で足りなくなるため、両者は対で保つ。
 */
const MIN_GAP_PCT = 16;

/** 使ってよい段の数の上限。増やすほど縦に伸びるので、読みやすさとの折り合いで止める。 */
const MAX_LANES = 4;

/**
 * 立場のピンを、ラベルが重ならない段へ割り振る（純粋関数）。
 *
 * 横位置の昇順に見て、**直前にその段へ置いたピンから十分離れている一番上の段**へ入れる。どの段も
 * 近すぎる場合は、**最後に置いたピンが最も左にある段**（＝いちばん余裕がある段）へ入れる。
 * 上限を超えて段を増やさないので、重なりを完全に消せない密度でも縦に伸び続けることはない。
 *
 * 返り値は**入力と同じ順**（呼び出し側が `stances[i]` と対応づけられるように）。
 * @param positions - 各ピンの横位置（0–100 の %）。入力順のまま渡す。
 * @param minGapPct - これ未満の間隔なら重なると判断する（既定 {@link MIN_GAP_PCT}）。
 * @param maxLanes - 使ってよい段数の上限（既定 {@link MAX_LANES}）。
 * @returns 各ピンの段番号（0 が軸にもっとも近い段）。入力と同じ順・同じ長さ。
 */
export function assignPinLanes(
  positions: readonly number[],
  minGapPct: number = MIN_GAP_PCT,
  maxLanes: number = MAX_LANES,
): number[] {
  const lanes = new Array<number>(positions.length).fill(0);
  // 各段に最後に置いたピンの横位置（-Infinity = まだ空）。
  const lastInLane: number[] = [];

  const order = positions
    .map((position, index) => ({ position, index }))
    .sort((a, b) => a.position - b.position);

  for (const { position, index } of order) {
    let chosen = lastInLane.findIndex((last) => position - last >= minGapPct);
    if (chosen === -1 && lastInLane.length < maxLanes) {
      chosen = lastInLane.length;
      lastInLane.push(Number.NEGATIVE_INFINITY);
    }
    if (chosen === -1) {
      // どの段も近すぎる。いちばん余裕のある（最後のピンが最も左の）段へ逃がす。
      chosen = lastInLane.reduce((best, last, lane) => (last < lastInLane[best] ? lane : best), 0);
    }
    lanes[index] = chosen;
    lastInLane[chosen] = position;
  }
  return lanes;
}

/**
 * ピン 1 つの実際の高さ（px）。点 16 ＋ 間 5 ＋ 媒体名の行 13 の積み上げ。
 *
 * 段の間隔は**これ以上**でなければならない。下回ると、ある段の媒体名が隣の段の点に食い込む
 * （実際に 24px にしていて重なっていた）。
 */
const PIN_HEIGHT = 34;

/** 段の間隔（px）。ピンの高さ＋わずかな余白。 */
const LANE_STEP = PIN_HEIGHT + 4;

/**
 * 段番号から、ピンを置く縦位置（px）を求める（純粋関数）。
 *
 * 段 0 を軸のすぐ上に置き、以降は上へ積む。軸の位置は CSS 側（`.line`）と揃える必要がある。
 * @param lane - 段番号（0 が軸にもっとも近い）。
 * @returns `top` に入れる px 値。
 */
export function laneTop(lane: number): number {
  return 30 + lane * LANE_STEP;
}

/**
 * 使った段数から軸の縦位置（px）を求める（純粋関数）。
 *
 * ピンは軸の上に積むので、段が増えたぶん軸を下げる。こうしないと段を増やしても上へはみ出す。
 * @param laneCount - 実際に使った段数（1 以上）。
 * @returns 軸（`.line`）の `top` に入れる px 値。
 */
export function axisTop(laneCount: number): number {
  return laneTop(Math.max(1, laneCount) - 1) + 27;
}

/**
 * 使った段数から軸全体の高さ（px）を求める（純粋関数）。
 * @param laneCount - 実際に使った段数（1 以上）。
 * @returns `.track` の高さに入れる px 値。
 */
export function trackHeight(laneCount: number): number {
  return axisTop(laneCount) + 63;
}
