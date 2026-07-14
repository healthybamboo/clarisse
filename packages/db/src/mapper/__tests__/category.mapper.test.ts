import { Category, PublishStatus, Slug } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { PCategoryRow } from "../../schema/d1";
import { categoryMapper } from "../category.mapper";
import { categoryInsertMapper } from "../categoryInsert.mapper";

function sample(): Category {
  return new Category({
    id: "c1",
    slug: new Slug("economy"),
    name: { en: "Economy", ja: "経済" },
    colorToken: "cat-economy",
    status: PublishStatus.Published,
  });
}

describe("CategoryMapper / CategoryInsertMapper", () => {
  it("正常系: ドメイン → 挿入行 → ドメイン で往復し同値に戻る（status は Published 固定）", () => {
    const original = sample();
    const insert = categoryInsertMapper.map(original);
    const back = categoryMapper.map(insert as PCategoryRow);

    expect(back.id).toBe(original.id);
    expect(back.slug.value).toBe("economy");
    expect(back.name).toEqual({ en: "Economy", ja: "経済" });
    expect(back.colorToken).toBe("cat-economy");
    expect(back.status).toBe(PublishStatus.Published);
    expect(back.equals(original)).toBe(true);
  });

  it("正常系: 挿入行では name が i18n JSON、status 列を持たない（投影で落とす）", () => {
    const insert = categoryInsertMapper.map(sample());
    expect(insert.name).toBe('{"en":"Economy","ja":"経済"}');
    expect("status" in insert).toBe(false);
  });
});
