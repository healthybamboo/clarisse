import { Region, RegionCode } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { NewRegionCommand } from "../../newRegionCommand.ts";
import { RegionInputMapper } from "../regionInput.mapper.ts";

const mapper = new RegionInputMapper();

function validCommand(): NewRegionCommand {
  return {
    id: "r1",
    code: RegionCode.Japan,
    name: { en: "Japan", ja: "日本" },
  };
}

describe("RegionInputMapper (NewRegionCommand → Region)", () => {
  it("正常系: 検証済みコマンドを Region へ写す", () => {
    const region = mapper.map(validCommand());
    expect(region).toBeInstanceOf(Region);
    expect(region.id).toBe("r1");
    expect(region.code).toBe(RegionCode.Japan);
    expect(region.name).toEqual({ en: "Japan", ja: "日本" });
    expect(region.isValid()).toBe(true);
  });

  it("異常系: 未知の地域コードは写すが isValid() が偽になる", () => {
    const region = mapper.map({ ...validCommand(), code: "XX" as RegionCode });
    expect(region.code).toBe("XX");
    expect(region.isValid()).toBe(false);
  });
});
