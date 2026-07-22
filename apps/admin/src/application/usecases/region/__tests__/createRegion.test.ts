import "reflect-metadata";
import { type Region, RegionCode } from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { CreateRegion } from "../createRegion.ts";
import { RegionInputMapper } from "../mapper/regionInput.mapper.ts";
import type { NewRegionCommand } from "../newRegionCommand.ts";
import { RegionValidationError } from "../regionValidationError.ts";
import { InMemoryRegionRepository } from "./inMemoryRegionRepository.ts";

function validInput(): NewRegionCommand {
  return {
    id: "r1",
    code: RegionCode.Japan,
    name: { en: "Japan", ja: "日本" },
  };
}

describe("CreateRegion", () => {
  let repo: InMemoryRegionRepository;
  let usecase: CreateRegion;

  beforeEach(() => {
    repo = new InMemoryRegionRepository();
    const c = container.createChildContainer();
    c.register(TOKENS.REGION_REPOSITORY, { useValue: repo });
    c.register(TOKENS.REGION_INPUT_MAPPER, { useClass: RegionInputMapper });
    usecase = c.resolve(CreateRegion);
  });

  it("正常系: 検証済み入力を保存して Region を返す", async () => {
    const region: Region = await usecase.execute(validInput());
    expect(region.id).toBe("r1");
    expect(region.code).toBe(RegionCode.Japan);
    expect(repo.store.has("r1")).toBe(true);
    expect((await repo.findById("r1"))?.name).toEqual({ en: "Japan", ja: "日本" });
  });

  it("異常系: 表示名(EN) が空だと RegionValidationError", async () => {
    const input = { ...validInput(), name: { en: "", ja: "日本" } };
    await expect(usecase.execute(input)).rejects.toBeInstanceOf(RegionValidationError);
  });

  it("異常系: 未知の地域コードだと RegionValidationError", async () => {
    const input = { ...validInput(), code: "XX" as RegionCode };
    await expect(usecase.execute(input)).rejects.toBeInstanceOf(RegionValidationError);
  });

  it("異常系: 同じ ID が既に存在すると拒否する", async () => {
    await usecase.execute(validInput());
    await expect(usecase.execute(validInput())).rejects.toThrow(/already exists/);
  });
});
