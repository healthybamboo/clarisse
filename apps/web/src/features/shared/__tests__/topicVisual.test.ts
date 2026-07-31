import { describe, expect, it } from "vitest";
import { buildTopicVisual, hashString, topicVisualBackground } from "../topicVisual";

describe("hashString", () => {
  it("正常系: 同じ文字列はいつでも同じ値になる", () => {
    // 図柄が揺れると、読者には記事の見た目が勝手に変わったように見える。
    expect(hashString("yen-160")).toBe(hashString("yen-160"));
  });

  it("正常系: 違う文字列は違う値になる", () => {
    expect(hashString("yen-160")).not.toBe(hashString("yen-161"));
  });

  it("異常系: 空文字でも値を返す", () => {
    expect(Number.isFinite(hashString(""))).toBe(true);
  });
});

describe("buildTopicVisual", () => {
  it("正常系: 同じ slug なら同じ図柄になる", () => {
    expect(buildTopicVisual("yen-160", "--cause")).toEqual(buildTopicVisual("yen-160", "--cause"));
  });

  it("正常系: slug が違えば図柄も変わる（一覧が単調にならない）", () => {
    const a = buildTopicVisual("yen-160", "--cause");
    const b = buildTopicVisual("tech-ai", "--cause");

    expect([a.angle, a.spotA.x, a.spotB.y]).not.toEqual([b.angle, b.spotA.x, b.spotB.y]);
  });

  it("正常系: 角度は斜めの範囲に収める（真横・真縦は平板に見える）", () => {
    for (const slug of ["a", "b", "yen-160", "とても長い slug の記事", "x".repeat(80)]) {
      const { angle } = buildTopicVisual(slug, "--cause");
      expect(angle).toBeGreaterThanOrEqual(20);
      expect(angle).toBeLessThanOrEqual(160);
    }
  });

  it("正常系: 光源は枠内に収まる", () => {
    for (const slug of ["a", "yen-160", "regression-flow", "x".repeat(50)]) {
      const { spotA, spotB } = buildTopicVisual(slug, "--future");
      for (const spot of [spotA, spotB]) {
        expect(spot.x).toBeGreaterThanOrEqual(0);
        expect(spot.x).toBeLessThanOrEqual(100);
        expect(spot.y).toBeGreaterThanOrEqual(0);
        expect(spot.y).toBeLessThanOrEqual(100);
      }
    }
  });

  it("正常系: カテゴリ配色トークンをそのまま持ち回る（色はテーマが決める）", () => {
    expect(buildTopicVisual("a", "--future").colorToken).toBe("--future");
  });
});

describe("topicVisualBackground", () => {
  it("正常系: カテゴリ色のトークンを参照する（明暗テーマに追従させる）", () => {
    const css = topicVisualBackground(buildTopicVisual("yen-160", "--cause"));

    expect(css).toContain("var(--cause)");
  });

  it("正常系: 外部の画像を一切参照しない（第三者の著作物を含めない）", () => {
    const css = topicVisualBackground(buildTopicVisual("yen-160", "--cause"));

    expect(css).not.toContain("url(");
    expect(css).not.toContain("http");
  });

  it("正常系: 同じ図柄からは同じ CSS が出る", () => {
    const visual = buildTopicVisual("yen-160", "--cause");

    expect(topicVisualBackground(visual)).toBe(topicVisualBackground(visual));
  });
});
