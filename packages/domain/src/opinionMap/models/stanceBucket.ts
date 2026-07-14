import type { PositionValue } from "./positionValue";

/**
 * 立場のバケット（意見軸上の粗い区分）。値は永続化・配信で使う安定した文字列。
 *
 * - `Left` … 是正
 * - `Neutral` … 中立
 * - `Right` … 容認
 */
export enum StanceBucket {
  Left = "LEFT",
  Neutral = "NEUTRAL",
  Right = "RIGHT",
}

/**
 * 中立とみなす {@link PositionValue} の絶対値の帯（この幅以内は {@link StanceBucket.Neutral}）。
 */
export const NEUTRAL_BAND = 0.2;

/**
 * 位置の値から表示バケットを導出する。
 *
 * `|value| <= NEUTRAL_BAND` は中立、それ未満（負）は是正、それ超（正）は容認。バケットは値の
 * 従属属性であり、{@link Stance} ではこの導出と整合していなければならない（`Stance.isValid`）。
 * @param positionValue - 意見軸上の位置（{@link PositionValue}）。
 * @returns 導出された {@link StanceBucket}。
 */
export function deriveBucket(positionValue: PositionValue): StanceBucket {
  const v = positionValue.value;
  if (Math.abs(v) <= NEUTRAL_BAND) return StanceBucket.Neutral;
  return v < 0 ? StanceBucket.Left : StanceBucket.Right;
}
