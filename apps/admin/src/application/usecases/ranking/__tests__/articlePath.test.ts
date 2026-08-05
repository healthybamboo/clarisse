import { describe, expect, it } from "vitest";
import { articleSlugOf } from "../articlePath.ts";

describe("articleSlugOf", () => {
  it("正常系: 記事ページのパスから slug を取り出す", () => {
    expect(articleSlugOf("/issues/yen-160")).toBe("yen-160");
    expect(articleSlugOf("/issues/yen-160/")).toBe("yen-160");
  });

  it("正常系: クエリ・ハッシュを落とす（同じ記事が二重に数えられないように）", () => {
    expect(articleSlugOf("/issues/yen-160?lang=ja")).toBe("yen-160");
    expect(articleSlugOf("/issues/yen-160#map")).toBe("yen-160");
  });

  it("正常系: 符号化された slug を復号する", () => {
    expect(articleSlugOf("/issues/%E5%86%86%E5%AE%89")).toBe("円安");
  });

  it("異常系: 記事ページ以外は null を返す", () => {
    expect(articleSlugOf("/")).toBeNull();
    expect(articleSlugOf("/list")).toBeNull();
    expect(articleSlugOf("/terms")).toBeNull();
    // 意見マップは記事そのものではない（別ページの閲覧を記事の順位に足さない）。
    expect(articleSlugOf("/map/yen-160")).toBeNull();
  });

  it("異常系: slug が空・入れ子のパスは採らない", () => {
    expect(articleSlugOf("/issues/")).toBeNull();
    expect(articleSlugOf("/issues")).toBeNull();
    expect(articleSlugOf("/issues/yen-160/edit")).toBeNull();
  });
});
