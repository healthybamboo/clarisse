import "reflect-metadata";
import { type Category, InvalidValueError, PublishStatus } from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { CategoryValidationError } from "../categoryValidationError.ts";
import { CreateCategory } from "../createCategory.ts";
import { CategoryInputMapper } from "../mapper/categoryInput.mapper.ts";
import type { NewCategoryCommand } from "../newCategoryCommand.ts";
import { InMemoryCategoryRepository } from "./inMemoryCategoryRepository.ts";

function validInput(): NewCategoryCommand {
  return {
    id: "c1",
    slug: "econ",
    name: { en: "Economy", ja: "経済" },
    colorToken: "--cat-econ",
    status: PublishStatus.Draft,
  };
}

describe("CreateCategory", () => {
  let repo: InMemoryCategoryRepository;
  let usecase: CreateCategory;

  beforeEach(() => {
    repo = new InMemoryCategoryRepository();
    const c = container.createChildContainer();
    c.register(TOKENS.CATEGORY_REPOSITORY, { useValue: repo });
    c.register(TOKENS.CATEGORY_INPUT_MAPPER, { useClass: CategoryInputMapper });
    usecase = c.resolve(CreateCategory);
  });

  it("正常系: 検証済み入力を保存して Category を返す", async () => {
    const category: Category = await usecase.execute(validInput());
    expect(category.id).toBe("c1");
    expect(category.slug.value).toBe("econ");
    expect(category.colorToken).toBe("--cat-econ");
    expect(repo.store.has("c1")).toBe(true);
    expect((await repo.findById("c1"))?.name).toEqual({ en: "Economy", ja: "経済" });
  });

  it("異常系: 表示名(EN) が空だと CategoryValidationError", async () => {
    const input = { ...validInput(), name: { en: "", ja: "経済" } };
    await expect(usecase.execute(input)).rejects.toBeInstanceOf(CategoryValidationError);
  });

  it("異常系: カラートークンが空だと CategoryValidationError", async () => {
    const input = { ...validInput(), colorToken: "" };
    await expect(usecase.execute(input)).rejects.toBeInstanceOf(CategoryValidationError);
  });

  it("異常系: slug が許可形でないと InvalidValueError", async () => {
    const input = { ...validInput(), slug: "Bad Slug" };
    await expect(usecase.execute(input)).rejects.toBeInstanceOf(InvalidValueError);
  });

  it("異常系: 同じ ID が既に存在すると拒否する", async () => {
    await usecase.execute(validInput());
    await expect(usecase.execute(validInput())).rejects.toThrow(/already exists/);
  });
});
