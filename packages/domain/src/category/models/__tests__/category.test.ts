import { describe, expect, it } from "vitest";
import { PublishStatus, Slug } from "../../../valueObject";
import { Category } from "../category";

function categoryWith(slug: Slug, nameEn = "Economy"): Category {
  return new Category({
    id: "c1",
    slug,
    name: { en: nameEn, ja: "経済" },
    colorToken: "cat-economy",
    status: PublishStatus.Published,
  });
}

describe("Category", () => {
  it("正常系: 保持する Slug が妥当で表示名/カラートークンが非空なら isValid は true", () => {
    expect(categoryWith(new Slug("economy")).isValid()).toBe(true);
  });

  it("異常系: 保持する Slug が不正だと isValid は false（子 VO の isValid を再帰的に呼ぶ）", () => {
    expect(categoryWith(new Slug("Economy!")).isValid()).toBe(false);
  });

  it("異常系: 表示名(EN)が空だと isValid は false", () => {
    expect(categoryWith(new Slug("economy"), "").isValid()).toBe(false);
  });

  it("正常系: equals は同一 ID なら true（Entity は ID 同一性）", () => {
    const a = categoryWith(new Slug("economy"));
    const b = categoryWith(new Slug("world"));
    expect(a.equals(b)).toBe(true);
  });
});
