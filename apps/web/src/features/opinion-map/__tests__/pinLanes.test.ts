import { describe, expect, it } from "vitest";
import { assignPinLanes, axisTop, laneTop, trackHeight } from "../pinLanes";

describe("assignPinLanes", () => {
  it("正常系: 十分離れていれば全部同じ段に並べる（無駄に縦へ広げない）", () => {
    expect(assignPinLanes([0, 20, 40, 60, 80, 100])).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("正常系: 近い位置のピンは別の段へ逃がす", () => {
    // もとは配列順で交互に振っていたため、近い位置が同じ段に来て名前が重なっていた。
    expect(assignPinLanes([50, 52])).toEqual([0, 1]);
  });

  it("正常系: 並び順ではなく横位置で段を決める", () => {
    // index % 2 だと [50, 90, 52] は 50 と 52 がどちらも段 0 になって重なる。
    expect(assignPinLanes([50, 90, 52])).toEqual([0, 0, 1]);
  });

  it("正常系: 返り値は入力と同じ順・同じ長さ", () => {
    const lanes = assignPinLanes([90, 10, 50]);

    expect(lanes).toHaveLength(3);
    expect(lanes[1]).toBe(0); // 一番左は最初の段に入る
  });

  it("正常系: 段が空いたら戻って詰める（下の段から使う）", () => {
    // 0 と 2 は近いので別段、18 は段 0 から十分離れているので段 0 に戻る。
    expect(assignPinLanes([0, 2, 18])).toEqual([0, 1, 0]);
  });

  it("正常系: 密集しても段数の上限を超えない", () => {
    const lanes = assignPinLanes([50, 51, 52, 53, 54, 55]);

    expect(Math.max(...lanes)).toBeLessThanOrEqual(3);
  });

  it("正常系: 上限に達したら最も余裕のある段へ逃がす", () => {
    // 5 本目の時点でどの段も近いので、最後のピンが最も左の段（0）へ入る。
    expect(assignPinLanes([50, 51, 52, 53, 54], 16, 4)).toEqual([0, 1, 2, 3, 0]);
  });

  it("正常系: 間隔のしきい値を変えられる", () => {
    expect(assignPinLanes([0, 10], 5)).toEqual([0, 0]);
    expect(assignPinLanes([0, 10], 20)).toEqual([0, 1]);
  });

  it("異常系: ピンが無ければ空配列", () => {
    expect(assignPinLanes([])).toEqual([]);
  });
});

describe("laneTop / axisTop / trackHeight", () => {
  it("正常系: 段が増えるほど上へ積む", () => {
    expect(laneTop(1)).toBeGreaterThan(laneTop(0));
  });

  it("正常系: 段が増えたぶん軸を下げる（ピンが上へはみ出さない）", () => {
    expect(axisTop(3)).toBeGreaterThan(axisTop(1));
    expect(axisTop(3)).toBeGreaterThan(laneTop(2));
  });

  it("正常系: 軸の高さは段数に応じて伸びる", () => {
    expect(trackHeight(4)).toBeGreaterThan(trackHeight(1));
  });

  it("異常系: 段数 0 でも 1 段ぶんの高さを確保する", () => {
    expect(trackHeight(0)).toBe(trackHeight(1));
  });
});

describe("段の間隔とピンの高さ", () => {
  it("正常系: 段の間隔はピンの高さを下回らない（媒体名が隣の段の点に食い込まない）", () => {
    // 点 16 ＋ 間 5 ＋ 媒体名の行 13 ≒ 34px。24px にしていて実際に重なっていた。
    expect(laneTop(1) - laneTop(0)).toBeGreaterThanOrEqual(34);
  });

  it("正常系: どの隣り合う段も同じ間隔で積む", () => {
    expect(laneTop(2) - laneTop(1)).toBe(laneTop(1) - laneTop(0));
  });

  it("正常系: 4 段ぶんのピンが軸の上に収まる", () => {
    // 最上段のピンの上端（中心から半分ぶん上）が枠の外へ出ないこと。
    expect(laneTop(3) - 17).toBeGreaterThan(0);
    expect(axisTop(4)).toBeGreaterThan(laneTop(3));
    expect(trackHeight(4)).toBeGreaterThan(axisTop(4));
  });
});
