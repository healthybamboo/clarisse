import {
  InvalidSlugError,
  MediaType,
  Outlet,
  PublishStatus,
  RegionCode,
  Slug,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { NewOutletCommand } from "../../newOutletCommand.ts";
import { OutletInputMapper } from "../outletInput.mapper.ts";

const mapper = new OutletInputMapper();

function validCommand(): NewOutletCommand {
  return {
    id: "o1",
    slug: "kurashi-shinpo",
    name: { en: "Kurashi Shimpo", ja: "くらし新報" },
    type: MediaType.Newspaper,
    regionCode: RegionCode.International,
    status: PublishStatus.Draft,
  };
}

describe("OutletInputMapper (NewOutletCommand → Outlet)", () => {
  it("正常系: 検証済みコマンドを Outlet へ写す", () => {
    const outlet = mapper.map(validCommand());
    expect(outlet).toBeInstanceOf(Outlet);
    expect(outlet.slug).toBeInstanceOf(Slug);
    expect(outlet.slug.value).toBe("kurashi-shinpo");
    expect(outlet.name).toEqual({ en: "Kurashi Shimpo", ja: "くらし新報" });
    expect(outlet.type).toBe(MediaType.Newspaper);
    expect(outlet.status).toBe(PublishStatus.Draft);
    expect(outlet.isValid()).toBe(true);
  });

  it("異常系: 不正な slug は InvalidSlugError を送出する", () => {
    const command = { ...validCommand(), slug: "Not A Slug" };
    expect(() => mapper.map(command)).toThrow(InvalidSlugError);
  });
});
