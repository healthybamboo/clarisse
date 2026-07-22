import { Category, InvalidSlugError, PublishStatus, Slug } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { NewCategoryCommand } from "../../newCategoryCommand.ts";
import { CategoryInputMapper } from "../categoryInput.mapper.ts";

const mapper = new CategoryInputMapper();

function validCommand(): NewCategoryCommand {
  return {
    id: "c1",
    slug: "econ",
    name: { en: "Economy", ja: "経済" },
    colorToken: "--cat-econ",
    status: PublishStatus.Published,
  };
}

describe("CategoryInputMapper (NewCategoryCommand → Category)", () => {
  it("正常系: 検証済みコマンドを Category へ写す", () => {
    const category = mapper.map(validCommand());
    expect(category).toBeInstanceOf(Category);
    expect(category.id).toBe("c1");
    expect(category.slug).toBeInstanceOf(Slug);
    expect(category.slug.value).toBe("econ");
    expect(category.name).toEqual({ en: "Economy", ja: "経済" });
    expect(category.colorToken).toBe("--cat-econ");
    expect(category.status).toBe(PublishStatus.Published);
    expect(category.isValid()).toBe(true);
  });

  it("正常系: 下書き状態をそのまま保つ", () => {
    const category = mapper.map({ ...validCommand(), status: PublishStatus.Draft });
    expect(category.status).toBe(PublishStatus.Draft);
  });

  it("異常系: slug が許可形でないと InvalidSlugError を送出する", () => {
    expect(() => mapper.map({ ...validCommand(), slug: "Bad Slug" })).toThrow(InvalidSlugError);
  });

  it("異常系: カラートークンが空だと写すが isValid() が偽になる", () => {
    const category = mapper.map({ ...validCommand(), colorToken: "" });
    expect(category.colorToken).toBe("");
    expect(category.isValid()).toBe(false);
  });
});
