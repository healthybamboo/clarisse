import "reflect-metadata";
import { MediaType, type Outlet, PublishStatus, RegionCode } from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { CreateOutlet } from "../createOutlet.ts";
import { OutletInputMapper } from "../mapper/outletInput.mapper.ts";
import type { NewOutletCommand } from "../newOutletCommand.ts";
import { OutletValidationError } from "../outletValidationError.ts";
import { InMemoryOutletRepository } from "./inMemoryOutletRepository.ts";

function validInput(): NewOutletCommand {
  return {
    id: "o1",
    slug: "kurashi-shinpo",
    name: { en: "Kurashi Shimpo", ja: "くらし新報" },
    type: MediaType.Newspaper,
    regionCode: RegionCode.International,
    status: PublishStatus.Draft,
  };
}

describe("CreateOutlet", () => {
  let repo: InMemoryOutletRepository;
  let usecase: CreateOutlet;

  beforeEach(() => {
    repo = new InMemoryOutletRepository();
    const c = container.createChildContainer();
    c.register(TOKENS.OUTLET_REPOSITORY, { useValue: repo });
    c.register(TOKENS.OUTLET_INPUT_MAPPER, { useClass: OutletInputMapper });
    usecase = c.resolve(CreateOutlet);
  });

  it("正常系: 検証済み入力を保存して Outlet を返す", async () => {
    const outlet: Outlet = await usecase.execute(validInput());
    expect(outlet.id).toBe("o1");
    expect(repo.store.has("o1")).toBe(true);
    expect((await repo.findById("o1"))?.slug.value).toBe("kurashi-shinpo");
  });

  it("異常系: 表示名(EN) が空だと OutletValidationError", async () => {
    const input = { ...validInput(), name: { en: "", ja: "くらし新報" } };
    await expect(usecase.execute(input)).rejects.toBeInstanceOf(OutletValidationError);
  });

  it("異常系: 同じ ID が既に存在すると拒否する", async () => {
    await usecase.execute(validInput());
    await expect(usecase.execute(validInput())).rejects.toThrow(/already exists/);
  });
});
