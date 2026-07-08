import type { Category } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { CategoryRow } from "../../rowTypes";
import { categoryInsertMapper } from "../categoryInsertMapper";
import { categoryMapper } from "../categoryMapper";

describe("category mappers", () => {
  it("round-trips category via insert/row", () => {
    const category: Category = {
      id: "cat-business",
      slug: "business",
      name: { en: "Business", ja: "経済" },
      colorToken: null,
      sortOrder: null,
    };
    const row = categoryInsertMapper.map(category) as unknown as CategoryRow;
    expect(categoryMapper.map(row)).toEqual(category);
  });
});
