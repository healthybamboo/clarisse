import { MediaType, Outlet, PublishStatus, RegionCode, Slug } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { PMediaOutletRow } from "../../schema/d1";
import { OutletMapper } from "../outlet.mapper";
import { OutletInsertMapper } from "../outletInsert.mapper";

const outletMapper = new OutletMapper();
const outletInsertMapper = new OutletInsertMapper();

const row: PMediaOutletRow = {
  id: "o1",
  slug: "kurashi-shimpo",
  name: '{"en":"Kurashi Shimpo","ja":"くらし新報"}',
  type: "NEWSPAPER",
  regionCode: "INTL",
};

function sample(): Outlet {
  return new Outlet({
    id: "o1",
    slug: new Slug("kurashi-shimpo"),
    name: { en: "Kurashi Shimpo", ja: "くらし新報" },
    type: MediaType.Newspaper,
    regionCode: RegionCode.International,
    status: PublishStatus.Published,
  });
}

describe("OutletMapper (行 → ドメイン)", () => {
  it("正常系: type を MediaType に、status を Published で復元する", () => {
    const o = outletMapper.map(row);
    expect(o.type).toBe(MediaType.Newspaper);
    expect(o.status).toBe(PublishStatus.Published);
    expect(o.slug.value).toBe("kurashi-shimpo");
    expect(o.name).toEqual({ en: "Kurashi Shimpo", ja: "くらし新報" });
    expect(o.isValid()).toBe(true);
  });
});

describe("OutletInsertMapper (ドメイン → 挿入行)", () => {
  it("正常系: status 列を持たず、type は enum 値の文字列", () => {
    const insert = outletInsertMapper.map(sample());
    expect(insert.type).toBe("NEWSPAPER");
    expect("status" in insert).toBe(false);
  });
});

describe("Outlet 往復", () => {
  it("正常系: 行 → ドメイン → 挿入行 で行に戻る", () => {
    expect(outletInsertMapper.map(outletMapper.map(row))).toEqual(row);
  });

  it("正常系: ドメイン → 挿入行 → ドメイン で同値に戻る", () => {
    const original = sample();
    const back = outletMapper.map(outletInsertMapper.map(original) as PMediaOutletRow);
    expect(back.equals(original)).toBe(true);
  });
});
