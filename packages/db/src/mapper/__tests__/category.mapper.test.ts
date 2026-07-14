import { Category, PublishStatus, Slug } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { PCategoryInsert, PCategoryRow } from "../../schema/d1";
import { CategoryMapper } from "../category.mapper";
import { CategoryInsertMapper } from "../categoryInsert.mapper";

const categoryMapper = new CategoryMapper();
const categoryInsertMapper = new CategoryInsertMapper();

const row: PCategoryRow = {
  id: "c1",
  slug: "economy",
  name: '{"en":"Economy","ja":"経済"}',
  colorToken: "cat-economy",
};

function sample(): Category {
  return new Category({
    id: "c1",
    slug: new Slug("economy"),
    name: { en: "Economy", ja: "経済" },
    colorToken: "cat-economy",
    status: PublishStatus.Published,
  });
}

describe("CategoryMapper (行 → ドメイン)", () => {
  it("正常系: 全フィールドを写し、status は Published で復元する", () => {
    const c = categoryMapper.map(row);
    expect(c.id).toBe("c1");
    expect(c.slug).toBeInstanceOf(Slug);
    expect(c.slug.value).toBe("economy");
    expect(c.name).toEqual({ en: "Economy", ja: "経済" });
    expect(c.colorToken).toBe("cat-economy");
    expect(c.status).toBe(PublishStatus.Published);
    expect(c.isValid()).toBe(true);
  });

  it("正常系: name の ja 欠落時は en にフォールバックする（parseI18n）", () => {
    const c = categoryMapper.map({ ...row, name: '{"en":"News"}' });
    expect(c.name).toEqual({ en: "News", ja: "News" });
  });
});

describe("CategoryInsertMapper (ドメイン → 挿入行)", () => {
  it("正常系: name を i18n JSON に畳み、status 列を持たない（投影で落とす）", () => {
    const insert: PCategoryInsert = categoryInsertMapper.map(sample());
    expect(insert).toEqual({
      id: "c1",
      slug: "economy",
      name: '{"en":"Economy","ja":"経済"}',
      colorToken: "cat-economy",
    });
    expect("status" in insert).toBe(false);
  });
});

describe("Category 往復", () => {
  it("正常系: ドメイン → 挿入行 → ドメイン で同値に戻る", () => {
    const original = sample();
    const back = categoryMapper.map(categoryInsertMapper.map(original) as PCategoryRow);
    expect(back.equals(original)).toBe(true);
    expect(back.name).toEqual(original.name);
    expect(back.status).toBe(PublishStatus.Published);
  });

  it("正常系: 行 → ドメイン → 挿入行 で行に戻る", () => {
    expect(categoryInsertMapper.map(categoryMapper.map(row))).toEqual(row);
  });
});
