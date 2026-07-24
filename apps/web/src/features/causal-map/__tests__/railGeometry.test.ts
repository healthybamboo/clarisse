import { describe, expect, it } from "vitest";
import {
  BRANCH_Y,
  branchPath,
  branchWidth,
  CORNER,
  focalPath,
  NESTED_TRUNK_WIDTH,
  ROOT_TRUNK_WIDTH,
  trunkPath,
} from "../railGeometry";

describe("branchWidth", () => {
  it("正常系: 確信度が高いほど枝が太くなる", () => {
    expect(branchWidth(20, ROOT_TRUNK_WIDTH)).toBeLessThan(branchWidth(90, ROOT_TRUNK_WIDTH));
  });

  it("正常系: 枝は必ず幹より細い（同じ太さだと縁が重なって濃く見えるため）", () => {
    for (const confidence of [0, 25, 50, 75, 100]) {
      expect(branchWidth(confidence, ROOT_TRUNK_WIDTH)).toBeLessThan(ROOT_TRUNK_WIDTH);
      expect(branchWidth(confidence, NESTED_TRUNK_WIDTH)).toBeLessThan(NESTED_TRUNK_WIDTH);
    }
  });

  it("正常系: 確信度 0 でも 1px は残す（線が消えない）", () => {
    expect(branchWidth(0, ROOT_TRUNK_WIDTH)).toBe(1);
  });

  it("異常系: 範囲外の確信度でも 1px 以上・幹未満に収める", () => {
    expect(branchWidth(-50, ROOT_TRUNK_WIDTH)).toBe(1);
    expect(branchWidth(999, ROOT_TRUNK_WIDTH)).toBe(ROOT_TRUNK_WIDTH - 1);
  });
});

describe("branchPath", () => {
  it("正常系: 幹の上から下りてカード左端の高さへ入る", () => {
    const d = branchPath(8, { x: 20, y: 100 }, true);
    // 始点は幹の x・アンカーより CORNER ぶん上。終点はカード左端で同じ高さ。
    expect(d).toBe(`M 8 ${100 - CORNER} Q 8 100 ${8 + CORNER} 100 L 20 100`);
  });

  it("正常系: 先頭ノードでは幹の下から立ち上げる", () => {
    const d = branchPath(8, { x: 20, y: 100 }, false);
    expect(d).toBe(`M 8 ${100 + CORNER} Q 8 100 ${8 + CORNER} 100 L 20 100`);
  });

  it("正常系: 始点が幹の中心線に乗る（幹と 1 本につながって見える）", () => {
    const trunkX = 42;
    const d = branchPath(trunkX, { x: 60, y: 10 }, true);
    expect(d.startsWith(`M ${trunkX} `)).toBe(true);
  });
});

describe("focalPath", () => {
  it("正常系: 焦点は曲げずに幹から水平につなぐ（ここが上下への分岐点になる）", () => {
    expect(focalPath(8, { x: 20, y: 500 })).toBe("M 8 500 L 20 500");
  });
});

describe("trunkPath", () => {
  it("正常系: 上端から下端までを 1 本の直線で引く", () => {
    expect(trunkPath(8, 30, 400)).toBe("M 8 30 L 8 400");
  });
});

describe("BRANCH_Y", () => {
  it("正常系: 枝の高さはカード上端から見出しの位置に置く", () => {
    expect(BRANCH_Y).toBeGreaterThan(0);
  });
});
