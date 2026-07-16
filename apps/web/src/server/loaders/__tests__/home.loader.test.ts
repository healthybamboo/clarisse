import { describe, expect, it } from "vitest";
import type { HomeRows } from "../../gateways/home.gateway";
import { buildHomeData } from "../home.loader";

const topicRow = {
  topicId: "i-1",
  slug: "yen-160",
  title: '{"en":"Yen breaks 160","ja":"円160円突破"}',
  categoryId: "c-econ",
  categoryName: '{"en":"Economy","ja":"経済"}',
  categoryColorToken: "--cat-econ",
  leadCauseConfidence: 72,
  leadFutureConfidence: null,
  isBreaking: 1,
  publishedAt: "2026-07-16T00:00:00Z",
};

const contestedRow = {
  opinionMapId: "om-1",
  topicId: "i-1",
  question: '{"en":"Should the BOJ intervene?","ja":"日銀は介入すべきか？"}',
  leftRatio: 0.5,
  neutralRatio: 0.2,
  rightRatio: 0.3,
  analyzedCount: 24,
};

describe("buildHomeData", () => {
  it("正常系: en で i18n を解決し isBreaking を真偽値へ畳む", () => {
    const rows: HomeRows = { topicCards: [topicRow], contestedPoints: [] };

    const data = buildHomeData(rows, "en");

    expect(data.error).toBeNull();
    expect(data.topicCards).toHaveLength(1);
    const card = data.topicCards[0];
    expect(card.title).toBe("Yen breaks 160");
    expect(card.categoryName).toBe("Economy");
    expect(card.isBreaking).toBe(true);
    expect(card.leadCauseConfidence).toBe(72);
    expect(card.leadFutureConfidence).toBeNull();
    expect(card.categoryColorToken).toBe("--cat-econ");
  });

  it("正常系: ja ロケールで i18n を解決する", () => {
    const rows: HomeRows = { topicCards: [topicRow], contestedPoints: [] };

    const data = buildHomeData(rows, "ja");

    expect(data.topicCards[0].title).toBe("円160円突破");
    expect(data.topicCards[0].categoryName).toBe("経済");
  });

  it("正常系: isBreaking=0 は false になる", () => {
    const rows: HomeRows = {
      topicCards: [{ ...topicRow, isBreaking: 0 }],
      contestedPoints: [],
    };

    expect(buildHomeData(rows, "en").topicCards[0].isBreaking).toBe(false);
  });

  it("正常系: 割れている論点の question を解決し比率はそのまま渡す", () => {
    const rows: HomeRows = { topicCards: [], contestedPoints: [contestedRow] };

    const data = buildHomeData(rows, "en");

    expect(data.contestedPoints).toHaveLength(1);
    const point = data.contestedPoints[0];
    expect(point.question).toBe("Should the BOJ intervene?");
    expect(point.leftRatio).toBe(0.5);
    expect(point.neutralRatio).toBe(0.2);
    expect(point.rightRatio).toBe(0.3);
    expect(point.analyzedCount).toBe(24);
  });

  it("正常系: 行が空なら空配列と error:null を返す", () => {
    const data = buildHomeData({ topicCards: [], contestedPoints: [] }, "en");

    expect(data.topicCards).toEqual([]);
    expect(data.contestedPoints).toEqual([]);
    expect(data.error).toBeNull();
  });
});
