import { Region, RegionCode } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { RegionMapper } from "../region.mapper.ts";
import { RegionRowMapper } from "../regionRow.mapper.ts";

const toDomain = new RegionMapper();
const toRow = new RegionRowMapper();

describe("RegionMapper (regions 行 → Region)", () => {
  it("正常系: i18n を展開し code を RegionCode に復元する", () => {
    const region = toDomain.map({
      id: "r1",
      code: "JP",
      name: '{"en":"Japan","ja":"日本"}',
    });
    expect(region).toBeInstanceOf(Region);
    expect(region.id).toBe("r1");
    expect(region.code).toBe(RegionCode.Japan);
    expect(region.name).toEqual({ en: "Japan", ja: "日本" });
    expect(region.isValid()).toBe(true);
  });

  it("正常系: name が JSON でない素の文字列なら両ロケールへ複製する", () => {
    const region = toDomain.map({ id: "r2", code: "US", name: "United States" });
    expect(region.name).toEqual({ en: "United States", ja: "United States" });
  });

  it("正常系: name の ja が欠けていれば en を流用する", () => {
    const region = toDomain.map({ id: "r3", code: "INTL", name: '{"en":"International"}' });
    expect(region.code).toBe(RegionCode.International);
    expect(region.name).toEqual({ en: "International", ja: "International" });
  });

  it("異常系: 未知の code はそのまま保持し isValid() が偽になる", () => {
    const region = toDomain.map({
      id: "r4",
      code: "XX",
      name: '{"en":"Nowhere","ja":"どこでもない"}',
    });
    expect(region.code).toBe("XX");
    expect(region.isValid()).toBe(false);
  });

  it("異常系: name(EN) が空だと isValid() が偽になる", () => {
    const region = toDomain.map({ id: "r5", code: "JP", name: '{"en":"","ja":""}' });
    expect(region.name).toEqual({ en: "", ja: "" });
    expect(region.isValid()).toBe(false);
  });
});

describe("RegionRowMapper (Region → regions 挿入行)", () => {
  it("正常系: code 値と i18n pack を投影する", () => {
    const row = toRow.map(
      new Region({
        id: "r1",
        code: RegionCode.Japan,
        name: { en: "Japan", ja: "日本" },
      }),
    );
    expect(row).toEqual({
      id: "r1",
      code: "JP",
      name: '{"en":"Japan","ja":"日本"}',
    });
  });

  it("正常系: 行 → ドメイン → 行 の往復で同値になる", () => {
    const row = {
      id: "r6",
      code: "US",
      name: '{"en":"United States","ja":"アメリカ合衆国"}',
    };
    expect(toRow.map(toDomain.map(row))).toEqual(row);
  });

  it("正常系: ドメイン → 行 → ドメイン の往復で同値になる", () => {
    const region = new Region({
      id: "r7",
      code: RegionCode.International,
      name: { en: "International", ja: "国際" },
    });
    const restored = toDomain.map(toRow.map(region));
    expect(restored.id).toBe(region.id);
    expect(restored.code).toBe(region.code);
    expect(restored.name).toEqual(region.name);
  });
});
