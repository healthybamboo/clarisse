import { Category, PublishStatus, Slug } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { CategoryMapper } from "../category.mapper.ts";
import { CategoryRowMapper } from "../categoryRow.mapper.ts";

const mapper = new CategoryMapper();
const toRow = new CategoryRowMapper();

describe("CategoryMapper (categories 行 → Category)", () => {
  it("正常系: i18n を展開し publish_status を status に復元する", () => {
    const category = mapper.map({
      id: "c1",
      slug: "economy",
      name: '{"en":"Economy","ja":"経済"}',
      colorToken: "cat-economy",
      publishStatus: PublishStatus.Published,
    });
    expect(category).toBeInstanceOf(Category);
    expect(category.slug).toBeInstanceOf(Slug);
    expect(category.slug.value).toBe("economy");
    expect(category.name).toEqual({ en: "Economy", ja: "経済" });
    expect(category.colorToken).toBe("cat-economy");
    expect(category.status).toBe(PublishStatus.Published);
    expect(category.isValid()).toBe(true);
  });

  it("正常系: 下書き状態も保つ", () => {
    const category = mapper.map({
      id: "c2",
      slug: "world",
      name: '{"en":"World","ja":"海外"}',
      colorToken: "cat-world",
      publishStatus: PublishStatus.Draft,
    });
    expect(category.status).toBe(PublishStatus.Draft);
  });

  it("正常系: name が JSON でない素の文字列なら両ロケールへ複製する", () => {
    const category = mapper.map({
      id: "c3",
      slug: "it",
      name: "Technology",
      colorToken: "--cat-it",
      publishStatus: PublishStatus.Draft,
    });
    expect(category.name).toEqual({ en: "Technology", ja: "Technology" });
  });

  it("異常系: slug が許可形でないと isValid() が偽になる", () => {
    const category = mapper.map({
      id: "c4",
      slug: "Bad Slug",
      name: '{"en":"Bad","ja":"だめ"}',
      colorToken: "--cat-life",
      publishStatus: PublishStatus.Draft,
    });
    expect(category.slug.value).toBe("Bad Slug");
    expect(category.isValid()).toBe(false);
  });

  it("異常系: 表示名(EN) が空だと isValid() が偽になる", () => {
    const category = mapper.map({
      id: "c5",
      slug: "econ",
      name: '{"en":"","ja":""}',
      colorToken: "--cat-econ",
      publishStatus: PublishStatus.Draft,
    });
    expect(category.isValid()).toBe(false);
  });
});

describe("CategoryRowMapper (Category → categories 挿入行)", () => {
  it("正常系: slug 値・i18n pack・カラートークン・公開状態を投影する", () => {
    const row = toRow.map(
      new Category({
        id: "c1",
        slug: new Slug("economy"),
        name: { en: "Economy", ja: "経済" },
        colorToken: "--cat-econ",
        status: PublishStatus.Published,
      }),
    );
    expect(row).toEqual({
      id: "c1",
      slug: "economy",
      name: '{"en":"Economy","ja":"経済"}',
      colorToken: "--cat-econ",
      publishStatus: PublishStatus.Published,
    });
  });

  it("正常系: 下書き状態も挿入行へ落とす", () => {
    const row = toRow.map(
      new Category({
        id: "c2",
        slug: new Slug("world"),
        name: { en: "World", ja: "海外" },
        colorToken: "--cat-world",
        status: PublishStatus.Draft,
      }),
    );
    expect(row.publishStatus).toBe(PublishStatus.Draft);
  });

  it("正常系: 行 → ドメイン → 行 の往復で同値になる", () => {
    const row = {
      id: "c6",
      slug: "domestic",
      name: '{"en":"Domestic","ja":"国内"}',
      colorToken: "--cat-domestic",
      publishStatus: PublishStatus.Archived,
    };
    expect(toRow.map(mapper.map(row))).toEqual(row);
  });

  it("正常系: ドメイン → 行 → ドメイン の往復で同値になる", () => {
    const category = new Category({
      id: "c7",
      slug: new Slug("breaking"),
      name: { en: "Breaking", ja: "速報" },
      colorToken: "--cat-breaking",
      status: PublishStatus.Published,
    });
    const restored = mapper.map(toRow.map(category));
    expect(restored.id).toBe(category.id);
    expect(restored.slug.value).toBe(category.slug.value);
    expect(restored.name).toEqual(category.name);
    expect(restored.colorToken).toBe(category.colorToken);
    expect(restored.status).toBe(category.status);
  });
});
