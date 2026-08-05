import { describe, expect, it } from "vitest";
import { assignRegions, rotationOf } from "../regionRotation.ts";

describe("assignRegions", () => {
  it("正常系: カテゴリの並びに地域を順ぐりに当てる", () => {
    expect(assignRegions(5, 3, 0)).toEqual([0, 1, 2, 0, 1]);
  });

  it("正常系: 回ごとのずらしで同じカテゴリが同じ地域に張り付かない", () => {
    // 先頭カテゴリ（＝速報）がいつも同じ地域を引くと、その地域のニュースだけが速報になる。
    expect(assignRegions(5, 3, 1)).toEqual([1, 2, 0, 1, 2]);
    expect(assignRegions(5, 3, 2)).toEqual([2, 0, 1, 2, 0]);
    expect(assignRegions(5, 3, 3)).toEqual(assignRegions(5, 3, 0));
  });

  it("正常系: 地域が 1 件ならすべてそこに当たる", () => {
    expect(assignRegions(4, 1, 7)).toEqual([0, 0, 0, 0]);
  });

  it("異常系: 地域もカテゴリも 0 件なら割り当てない（地域を指定しない運用に落ちる）", () => {
    expect(assignRegions(3, 0, 0)).toEqual([]);
    expect(assignRegions(0, 3, 0)).toEqual([]);
  });

  it("異常系: 負のずらしでも範囲内の添字を返す", () => {
    expect(assignRegions(3, 3, -1)).toEqual([2, 0, 1]);
  });
});

describe("rotationOf", () => {
  it("正常系: 1 時間ごとに 1 つ進む（連続する実行で割り当てが変わる）", () => {
    const base = rotationOf("2026-07-29T06:00:00.000Z");
    expect(rotationOf("2026-07-29T07:00:00.000Z")).toBe(base + 1);
    // 同じ時刻なら同じ値（記録から割り当てを再現できる）。
    expect(rotationOf("2026-07-29T06:30:00.000Z")).toBe(base);
  });

  it("異常系: 時刻として読めなければ 0 を返す", () => {
    expect(rotationOf("not-a-time")).toBe(0);
  });
});
