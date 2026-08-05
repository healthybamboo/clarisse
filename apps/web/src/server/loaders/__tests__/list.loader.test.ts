import type { schema } from "@clarisse/db";
import { describe, expect, it } from "vitest";
import type { ListRows } from "../../gateways/list.gateway";
import { buildListData } from "../list.loader";

/** 記事カード 1 行（絞り込みは SQL 側でやるので、ここは解決用の素材だけ）。 */
function row(topicId: string, titleEn: string, categoryId: string): schema.VTopicCardRow {
  return {
    topicId,
    slug: topicId,
    title: JSON.stringify({ en: titleEn, ja: titleEn }),
    categoryId,
    categoryName: JSON.stringify({ en: "Economy", ja: "経済" }),
    categoryColorToken: "--cat-econ",
    heroImageUrl: null,
    heroImageCreditOutlet: null,
    heroImageCreditUrl: null,
    heroImageProvenance: null,
    leadCauseConfidence: 70,
    leadFutureConfidence: null,
    isBreaking: 0,
    publishedAt: "2026-07-16T00:00:00Z",
  };
}

/** カテゴリ 1 件。 */
function category(id: string, en: string, ja: string): schema.PCategoryRow {
  return { id, slug: id, name: JSON.stringify({ en, ja }), colorToken: `--cat-${id}` };
}

/** gateway が返す形（SQL 側で絞り込み・ページ送り済み）。 */
function rows(overrides: Partial<ListRows> = {}): ListRows {
  return {
    cards: [row("t1", "Yen breaks 160", "c-econ")],
    total: 3,
    facets: [
      { categoryId: "c-econ", total: 2 },
      { categoryId: "c-world", total: 1 },
    ],
    categories: [
      category("c-econ", "Economy", "経済"),
      category("c-world", "World", "国際"),
      category("c-tech", "Technology", "テクノロジー"),
    ],
    pageSize: 24,
    ...overrides,
  };
}

describe("buildListData", () => {
  it("正常系: 受け取った行をそのまま解決する（ここでは絞り込まない）", () => {
    // 検索語もカテゴリもページ送りも SQL 側で適用済み。loader が二重に絞ると件数が狂う。
    const data = buildListData(rows(), { categoryId: null, query: "存在しない語", page: 1 }, "ja");

    expect(data.cards.map((card) => card.topicId)).toEqual(["t1"]);
  });

  it("正常系: ファセットは該当が 1 件以上あるカテゴリだけ出す", () => {
    const data = buildListData(rows(), { categoryId: null, query: "", page: 1 }, "ja");

    expect(data.facets.map((facet) => [facet.name, facet.count])).toEqual([
      ["経済", 2],
      ["国際", 1],
    ]);
    // 0 件のカテゴリは押しても空なので選択肢に出さない。
    expect(data.facets.some((facet) => facet.name === "テクノロジー")).toBe(false);
  });

  it("正常系: 選択中のカテゴリに active を立てる", () => {
    const data = buildListData(rows(), { categoryId: "c-world", query: "", page: 1 }, "ja");

    expect(data.facets.find((facet) => facet.active)?.name).toBe("国際");
  });

  it("正常系: ナビは 0 件のカテゴリも含む全カテゴリ", () => {
    const data = buildListData(rows(), { categoryId: null, query: "", page: 1 }, "ja");

    expect(data.navCategories.map((c) => c.name)).toEqual(["経済", "国際", "テクノロジー"]);
  });

  it("正常系: ページ数は該当件数と 1 ページの件数から出す", () => {
    const data = buildListData(
      rows({ total: 50, pageSize: 24 }),
      { categoryId: null, query: "", page: 2 },
      "ja",
    );

    expect(data.shownTotal).toBe(50);
    expect(data.pageCount).toBe(3);
    expect(data.page).toBe(2);
  });

  it("正常系: カテゴリを選んでいればそのカテゴリの件数でページ数を出す", () => {
    const data = buildListData(
      rows({ total: 50, facets: [{ categoryId: "c-econ", total: 30 }], pageSize: 24 }),
      { categoryId: "c-econ", query: "", page: 1 },
      "ja",
    );

    expect(data.shownTotal).toBe(30);
    expect(data.pageCount).toBe(2);
  });

  it("異常系: 範囲外のページ番号は端に丸める", () => {
    const data = buildListData(
      rows({ total: 10 }),
      { categoryId: null, query: "", page: 99 },
      "ja",
    );

    expect(data.pageCount).toBe(1);
    expect(data.page).toBe(1);
  });

  it("異常系: 該当 0 件でもページ数は 1（「0 件」を出す 1 枚がある）", () => {
    const data = buildListData(
      rows({ cards: [], total: 0, facets: [] }),
      { categoryId: null, query: "無い語", page: 1 },
      "ja",
    );

    expect(data.pageCount).toBe(1);
    expect(data.cards).toEqual([]);
    expect(data.facets).toEqual([]);
  });
});
