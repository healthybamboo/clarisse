import type { schema } from "@clarisse/db";
import { describe, expect, it } from "vitest";
import { buildListData } from "../list.loader";

function row(
  topicId: string,
  slug: string,
  titleEn: string,
  categoryId: string,
  categoryName: string,
): schema.VTopicCardRow {
  return {
    topicId,
    slug,
    title: JSON.stringify({ en: titleEn, ja: titleEn }),
    categoryId,
    categoryName: JSON.stringify({ en: categoryName, ja: categoryName }),
    categoryColorToken: "--cat-econ",
    heroImageUrl: null,
    heroImageCreditOutlet: null,
    heroImageCreditUrl: null,
    leadCauseConfidence: 70,
    leadFutureConfidence: null,
    isBreaking: 0,
    publishedAt: "2026-07-16T00:00:00Z",
  };
}

const rows: schema.VTopicCardRow[] = [
  row("t1", "yen", "Yen breaks 160", "c-econ", "Economy"),
  row("t2", "rates", "Yen rate outlook", "c-econ", "Economy"),
  row("t3", "world", "Global markets slip", "c-world", "World"),
];

describe("buildListData", () => {
  it("正常系: 検索語でタイトル部分一致（大文字小文字無視）", () => {
    const data = buildListData(rows, { categoryId: null, query: "YEN" }, "en");
    expect(data.cards.map((c) => c.topicId)).toEqual(["t1", "t2"]);
    expect(data.total).toBe(2);
  });

  it("正常系: カテゴリで絞り込む（検索語と併用）", () => {
    const data = buildListData(rows, { categoryId: "c-world", query: "" }, "en");
    expect(data.cards.map((c) => c.topicId)).toEqual(["t3"]);
    expect(data.total).toBe(3); // total は検索語該当（カテゴリ絞り前）
  });

  it("正常系: ファセットは検索語該当をカテゴリ集計し active を立てる", () => {
    const data = buildListData(rows, { categoryId: "c-econ", query: "yen" }, "en");
    // 検索語 yen: Economy 2 件のみ該当
    expect(data.facets).toEqual([{ id: "c-econ", name: "Economy", count: 2, active: true }]);
  });

  it("正常系: 空検索は全件、ファセットは全カテゴリ", () => {
    const data = buildListData(rows, { categoryId: null, query: "" }, "en");
    expect(data.cards).toHaveLength(3);
    expect(data.facets.map((f) => f.id)).toEqual(["c-econ", "c-world"]);
    expect(data.facets.map((f) => f.count)).toEqual([2, 1]);
  });
});
