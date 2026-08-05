import type { schema } from "@clarisse/db";
import { describe, expect, it } from "vitest";
import type { HomeRows } from "../../gateways/home.gateway";
import { buildHomeData } from "../home.loader";

function topicRow(over: Partial<HomeRows["topicCards"][number]> = {}) {
  return {
    topicId: "i-1",
    slug: "yen-160",
    title: '{"en":"Yen breaks 160","ja":"円160円突破"}',
    categoryId: "c-econ",
    categoryName: '{"en":"Economy","ja":"経済"}',
    categoryColorToken: "--cat-econ",
    heroImageUrl: null,
    heroImageCreditOutlet: null,
    heroImageCreditUrl: null,
    heroImageProvenance: null,
    leadCauseConfidence: 78,
    leadFutureConfidence: 72,
    isBreaking: 0,
    publishedAt: "2026-07-16T00:00:00Z",
    ...over,
  };
}

const contestedRow = {
  opinionMapId: "om-1",
  eventId: "ev-1",
  topicSlug: "yen-160" as string | null,
  title: '{"en":"Should the BOJ intervene?","ja":"日銀は介入すべきか？"}',
  leftRatio: 0.5,
  neutralRatio: 0.2,
  rightRatio: 0.3,
  analyzedCount: 24,
};

/** カテゴリ 1 件（gateway が読む p_category の行）。 */
function categoryRow(id: string, en: string, ja: string): schema.PCategoryRow {
  return { id, slug: id, name: JSON.stringify({ en, ja }), colorToken: `--cat-${id}` };
}

describe("buildHomeData", () => {
  it("正常系: 先頭を hero、残りを stories に割り当てる", () => {
    const rows: HomeRows = {
      topicCards: [topicRow(), topicRow({ topicId: "i-2", slug: "s2" })],
      contestedPoints: [],
      rankingEntries: [],
      categories: [],
    };

    const data = buildHomeData(rows, "en");

    expect(data.hero?.topicId).toBe("i-1");
    expect(data.hero?.title).toBe("Yen breaks 160");
    expect(data.stories.map((s) => s.topicId)).toEqual(["i-2"]);
  });

  it("正常系: ヒーロー画像 URL を hero/カードのビューモデルへ写す", () => {
    const url = "https://img.clarisse.example/hero/i-1/a.jpg";
    const data = buildHomeData(
      {
        topicCards: [topicRow({ heroImageUrl: url }), topicRow({ topicId: "i-2", slug: "s2" })],
        contestedPoints: [],
        rankingEntries: [],
        categories: [],
      },
      "en",
    );
    expect(data.hero?.heroImageUrl).toBe(url);
    // 未設定の行は null のまま。
    expect(data.stories[0]?.heroImageUrl).toBeNull();
  });

  it("正常系: 割れているイシューに、記事へ遷移するための slug を運ぶ", () => {
    const data = buildHomeData(
      {
        topicCards: [],
        contestedPoints: [contestedRow],
        rankingEntries: [],
        categories: [],
      },
      "ja",
    );
    expect(data.contestedPoints[0]?.topicSlug).toBe("yen-160");
  });

  it("正常系: 記事がまだ無い論点は slug が null（リンクにしない）", () => {
    const data = buildHomeData(
      {
        topicCards: [],
        contestedPoints: [{ ...contestedRow, topicSlug: null }],
        rankingEntries: [],
        categories: [],
      },
      "ja",
    );
    expect(data.contestedPoints[0]?.topicSlug).toBeNull();
  });

  it("異常系: 出所つき（借り物）のヒーロー画像は載せない（借用をやめる前の旧データ）", () => {
    const data = buildHomeData(
      {
        topicCards: [
          topicRow({
            heroImageUrl: "https://cdn.example.com/reuters/photo.jpg",
            heroImageCreditOutlet: "Reuters",
            heroImageCreditUrl: "https://www.reuters.com/markets/yen",
          }),
        ],
        contestedPoints: [],
        rankingEntries: [],
        categories: [],
      },
      "en",
    );
    expect(data.hero?.heroImageUrl).toBeNull();
  });

  it("正常系: 記事カードに公開日を ISO と読者向け表記で載せる（ロケール別）", () => {
    const rows: HomeRows = {
      topicCards: [topicRow()],
      contestedPoints: [],
      rankingEntries: [],
      categories: [],
    };
    const en = buildHomeData(rows, "en");
    const ja = buildHomeData(rows, "ja");
    expect(en.hero?.publishedAt).toBe("2026-07-16T00:00:00Z");
    expect(en.hero?.publishedAtLabel).toBe("July 16, 2026");
    expect(ja.hero?.publishedAtLabel).toBe("2026年7月16日");
  });

  it("正常系: 公開日が無いカードは表記も null（何も表示しない）", () => {
    const data = buildHomeData(
      {
        topicCards: [topicRow({ publishedAt: null })],
        contestedPoints: [],
        rankingEntries: [],
        categories: [],
      },
      "en",
    );
    expect(data.hero?.publishedAt).toBeNull();
    expect(data.hero?.publishedAtLabel).toBeNull();
  });

  it("正常系: isBreaking の先頭を breaking に入れ、無ければ null", () => {
    const withBreaking = buildHomeData(
      {
        topicCards: [topicRow(), topicRow({ topicId: "i-2", isBreaking: 1 })],
        contestedPoints: [],
        rankingEntries: [],
        categories: [],
      },
      "en",
    );
    expect(withBreaking.breaking?.topicId).toBe("i-2");
    expect(withBreaking.breaking?.isBreaking).toBe(true);

    const noBreaking = buildHomeData(
      { topicCards: [topicRow()], contestedPoints: [], rankingEntries: [], categories: [] },
      "en",
    );
    expect(noBreaking.breaking).toBeNull();
  });

  it("正常系: gateway が読んだカテゴリ別の行をそのまま束ねる", () => {
    // カテゴリ別は gateway が**カテゴリごとに件数を区切って**読む。loader は全件を束ね直さない。
    const data = buildHomeData(
      {
        topicCards: [topicRow()],
        contestedPoints: [],
        rankingEntries: [],
        categories: [
          {
            category: categoryRow("c-econ", "Economy", "経済"),
            cards: [topicRow({ topicId: "i-1" }), topicRow({ topicId: "i-3", slug: "s3" })],
          },
          {
            category: categoryRow("c-world", "World", "国際"),
            cards: [topicRow({ topicId: "i-2", slug: "s2" })],
          },
        ],
      },
      "en",
    );

    expect(data.categoryGroups.map((g) => g.categoryId)).toEqual(["c-econ", "c-world"]);
    expect(data.categoryGroups[0].cards.map((c) => c.topicId)).toEqual(["i-1", "i-3"]);
    expect(data.categories.map((c) => c.name)).toEqual(["Economy", "World"]);
  });

  it("正常系: ランキングを公開トピックから採番して作る（プレースホルダ）", () => {
    const rows: HomeRows = {
      topicCards: [topicRow(), topicRow({ topicId: "i-2", slug: "s2" })],
      contestedPoints: [],
      rankingEntries: [],
      categories: [],
    };

    const data = buildHomeData(rows, "en");

    expect(data.ranking).toHaveLength(2);
    expect(data.ranking[0]).toMatchObject({ rank: 1, slug: "yen-160", source: "Economy" });
    expect(data.ranking[1].rank).toBe(2);
  });

  it("正常系: v_ranking_entry の編集ピックを先頭にし残りを新着で埋める", () => {
    const rows: HomeRows = {
      topicCards: [topicRow(), topicRow({ topicId: "i-2", slug: "s2" })],
      contestedPoints: [],
      rankingEntries: [
        {
          id: "r1",
          topicId: "i-2",
          rank: 1,
          title: '{"en":"Curated pick","ja":"編集ピック"}',
          sourceName: '{"en":"Editors","ja":"編集部"}',
        },
      ],
      categories: [],
    };

    const data = buildHomeData(rows, "en");

    // 器の編集ピック（i-2）が先頭、残りは新着（i-1）で埋まる。
    expect(data.ranking[0]).toMatchObject({
      rank: 1,
      slug: "s2",
      title: "Curated pick",
      source: "Editors",
    });
    expect(data.ranking[1]).toMatchObject({ rank: 2, slug: "yen-160" });
  });

  it("正常系: 器のエントリが未公開トピックなら除外して新着で埋める", () => {
    const rows: HomeRows = {
      topicCards: [topicRow()],
      contestedPoints: [],
      rankingEntries: [
        {
          id: "r1",
          topicId: "not-published",
          rank: 1,
          title: '{"en":"x","ja":"x"}',
          sourceName: null,
        },
      ],
      categories: [],
    };

    const data = buildHomeData(rows, "en");

    expect(data.ranking).toHaveLength(1);
    expect(data.ranking[0].slug).toBe("yen-160");
  });

  it("正常系: ja ロケールで i18n を解決する", () => {
    const data = buildHomeData(
      {
        topicCards: [topicRow()],
        contestedPoints: [contestedRow],
        rankingEntries: [],
        categories: [{ category: categoryRow("c-econ", "Economy", "経済"), cards: [topicRow()] }],
      },
      "ja",
    );

    expect(data.hero?.title).toBe("円160円突破");
    expect(data.categoryGroups[0].categoryName).toBe("経済");
    expect(data.contestedPoints[0].title).toBe("日銀は介入すべきか？");
  });

  it("正常系: 割れている issue の比率はそのまま渡す", () => {
    const data = buildHomeData(
      { topicCards: [], contestedPoints: [contestedRow], rankingEntries: [], categories: [] },
      "en",
    );

    const point = data.contestedPoints[0];
    expect(point.title).toBe("Should the BOJ intervene?");
    expect(point.leftRatio).toBe(0.5);
    expect(point.analyzedCount).toBe(24);
  });

  it("正常系: 行が空なら hero=null・空配列・error:null", () => {
    const data = buildHomeData(
      { topicCards: [], contestedPoints: [], rankingEntries: [], categories: [] },
      "en",
    );

    expect(data.hero).toBeNull();
    expect(data.breaking).toBeNull();
    expect(data.stories).toEqual([]);
    expect(data.categoryGroups).toEqual([]);
    expect(data.ranking).toEqual([]);
    expect(data.error).toBeNull();
  });
});
