import { Category, PublishStatus, Slug } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { CategoryMapper } from "../category.mapper.ts";

const mapper = new CategoryMapper();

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
});
