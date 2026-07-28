import { MediaType, Outlet, PublishStatus, RegionCode, Slug } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { OutletMapper } from "../outlet.mapper.ts";
import { OutletRowMapper } from "../outletRow.mapper.ts";

const toDomain = new OutletMapper();
const toRow = new OutletRowMapper();

describe("OutletMapper (outlets 行 → Outlet)", () => {
  it("正常系: i18n を展開し type/publish_status を復元する", () => {
    const outlet = toDomain.map({
      id: "o1",
      slug: "kurashi-shinpo",
      name: '{"en":"Kurashi Shimpo","ja":"くらし新報"}',
      type: MediaType.Newspaper,
      regionCode: RegionCode.International,
      publishStatus: PublishStatus.Published,
    });
    expect(outlet).toBeInstanceOf(Outlet);
    expect(outlet.slug).toBeInstanceOf(Slug);
    expect(outlet.slug.value).toBe("kurashi-shinpo");
    expect(outlet.name).toEqual({ en: "Kurashi Shimpo", ja: "くらし新報" });
    expect(outlet.type).toBe(MediaType.Newspaper);
    expect(outlet.status).toBe(PublishStatus.Published);
    expect(outlet.isValid()).toBe(true);
  });

  it("正常系: 下書き状態も保つ", () => {
    const outlet = toDomain.map({
      id: "o2",
      slug: "wire-jp",
      name: '{"en":"Wire JP","ja":"通信JP"}',
      type: MediaType.WireService,
      regionCode: RegionCode.International,
      publishStatus: PublishStatus.Draft,
    });
    expect(outlet.status).toBe(PublishStatus.Draft);
  });

  it("正常系: name が JSON でない素の文字列なら両ロケールへ複製する", () => {
    const outlet = toDomain.map({
      id: "o3",
      slug: "broken",
      name: "Plain Name",
      type: MediaType.Authority,
      regionCode: RegionCode.International,
      publishStatus: PublishStatus.Draft,
    });
    expect(outlet.name).toEqual({ en: "Plain Name", ja: "Plain Name" });
  });
});

describe("OutletRowMapper (Outlet → outlets 挿入行)", () => {
  it("正常系: slug 値・i18n pack・type/publish_status を投影する", () => {
    const row = toRow.map(
      new Outlet({
        id: "o1",
        slug: Slug.of("kurashi-shinpo"),
        name: { en: "Kurashi Shimpo", ja: "くらし新報" },
        type: MediaType.Newspaper,
        regionCode: RegionCode.International,
        status: PublishStatus.Published,
      }),
    );
    expect(row).toEqual({
      id: "o1",
      slug: "kurashi-shinpo",
      name: '{"en":"Kurashi Shimpo","ja":"くらし新報"}',
      type: MediaType.Newspaper,
      regionCode: RegionCode.International,
      publishStatus: PublishStatus.Published,
    });
  });

  it("正常系: 行 → ドメイン → 行 の往復で同値になる", () => {
    const row = {
      id: "o4",
      slug: "econ-daily",
      name: '{"en":"Econ Daily","ja":"経済日報"}',
      type: MediaType.Institute,
      regionCode: RegionCode.International,
      publishStatus: PublishStatus.Published,
    };
    expect(toRow.map(toDomain.map(row))).toEqual(row);
  });
});
