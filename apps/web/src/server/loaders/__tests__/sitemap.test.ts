import { describe, expect, it } from "vitest";
import {
  buildSitemapEntries,
  renderRobotsTxt,
  renderSitemapXml,
  type SitemapTopic,
} from "../sitemap";

function topic(overrides: Partial<SitemapTopic> = {}): SitemapTopic {
  return {
    slug: "yen-160",
    publishedAt: "2026-07-29T00:00:00Z",
    categoryId: "cat-economy",
    ...overrides,
  };
}

describe("buildSitemapEntries", () => {
  it("正常系: トップ・一覧・記事・カテゴリ・規約類を載せる", () => {
    const paths = buildSitemapEntries([topic()]).map((entry) => entry.path);

    expect(paths).toContain("/");
    expect(paths).toContain("/list");
    expect(paths).toContain("/issues/yen-160");
    expect(paths).toContain("/list?category=cat-economy");
    expect(paths).toContain("/terms");
    expect(paths).toContain("/privacy");
    expect(paths).toContain("/citation");
    expect(paths).toContain("/ai");
    expect(paths).toContain("/contact");
  });

  it("正常系: 言語の変種は載せない（同じ内容が別 URL として重複するため）", () => {
    const paths = buildSitemapEntries([topic()]).map((entry) => entry.path);

    expect(paths.some((path) => path.includes("lang="))).toBe(false);
  });

  it("正常系: /map は載せない（/issues と実質同じ内容のため）", () => {
    const paths = buildSitemapEntries([topic()]).map((entry) => entry.path);

    expect(paths.some((path) => path.startsWith("/map/"))).toBe(false);
  });

  it("正常系: カテゴリは重複を除いて実在するものだけ載せる", () => {
    const paths = buildSitemapEntries([
      topic({ slug: "a", categoryId: "cat-economy" }),
      topic({ slug: "b", categoryId: "cat-economy" }),
      topic({ slug: "c", categoryId: "cat-tech" }),
    ]).map((entry) => entry.path);

    expect(paths.filter((path) => path === "/list?category=cat-economy")).toHaveLength(1);
    expect(paths).toContain("/list?category=cat-tech");
  });

  it("正常系: トップの最終更新はいちばん新しい記事の公開日にする", () => {
    const entries = buildSitemapEntries([
      topic({ slug: "old", publishedAt: "2026-07-01T00:00:00Z" }),
      topic({ slug: "new", publishedAt: "2026-07-29T00:00:00Z" }),
    ]);

    expect(entries[0].path).toBe("/");
    expect(entries[0].lastModified).toBe("2026-07-29T00:00:00Z");
  });

  it("正常系: 記事の最終更新はその記事の公開日にする", () => {
    const entry = buildSitemapEntries([topic({ publishedAt: "2026-07-10T00:00:00Z" })]).find(
      (e) => e.path === "/issues/yen-160",
    );

    expect(entry?.lastModified).toBe("2026-07-10T00:00:00Z");
  });

  it("異常系: 記事が 1 本も無くても固定ページは載る", () => {
    const paths = buildSitemapEntries([]).map((entry) => entry.path);

    expect(paths).toEqual(["/", "/list", "/terms", "/privacy", "/citation", "/ai", "/contact"]);
  });
});

describe("renderSitemapXml", () => {
  it("正常系: origin を付けた絶対 URL を出す", () => {
    const xml = renderSitemapXml(buildSitemapEntries([topic()]), "https://clarisse.news");

    expect(xml).toContain("<loc>https://clarisse.news/issues/yen-160</loc>");
  });

  it("正常系: origin の末尾スラッシュで二重スラッシュを作らない", () => {
    const xml = renderSitemapXml(
      [{ path: "/", lastModified: null, priority: 1 }],
      "https://a.dev/",
    );

    expect(xml).toContain("<loc>https://a.dev/</loc>");
    expect(xml).not.toContain("//</loc>");
  });

  it("正常系: クエリの & を escape する（生のままだと XML が壊れる）", () => {
    const xml = renderSitemapXml(
      [{ path: "/list?category=a&page=2", lastModified: null, priority: 0.5 }],
      "https://a.dev",
    );

    expect(xml).toContain("&amp;page=2");
    expect(xml).not.toMatch(/[^&]&[^a]/);
  });

  it("正常系: lastmod は日付だけにする", () => {
    const xml = renderSitemapXml(
      [{ path: "/", lastModified: "2026-07-29T12:34:56Z", priority: 1 }],
      "https://a.dev",
    );

    expect(xml).toContain("<lastmod>2026-07-29</lastmod>");
  });

  it("正常系: 最終更新が無いエントリは lastmod を出さない", () => {
    const xml = renderSitemapXml(
      [{ path: "/terms", lastModified: null, priority: 0.1 }],
      "https://a.dev",
    );

    expect(xml).not.toContain("<lastmod>");
  });

  it("異常系: エントリが空でも妥当な XML を返す", () => {
    const xml = renderSitemapXml([], "https://a.dev");

    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain("<urlset");
    expect(xml).toContain("</urlset>");
  });
});

describe("renderRobotsTxt", () => {
  it("正常系: クロールを許し、サイトマップの場所を示す", () => {
    const txt = renderRobotsTxt("https://clarisse.news");

    expect(txt).toContain("User-agent: *");
    expect(txt).toContain("Allow: /");
    expect(txt).toContain("Sitemap: https://clarisse.news/sitemap.xml");
  });

  it("正常系: API は拾わせない（疎通確認用の JSON を検索結果に出さない）", () => {
    expect(renderRobotsTxt("https://a.dev")).toContain("Disallow: /api/");
  });

  it("正常系: origin の末尾スラッシュで二重スラッシュを作らない", () => {
    expect(renderRobotsTxt("https://a.dev/")).toContain("Sitemap: https://a.dev/sitemap.xml");
  });
});
