import { MediaType, Outlet, PublishStatus, Slug } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { PMediaOutletRow } from "../../schema/d1";
import { outletMapper } from "../outlet.mapper";
import { outletInsertMapper } from "../outletInsert.mapper";

function sample(): Outlet {
  return new Outlet({
    id: "o1",
    slug: new Slug("kurashi-shimpo"),
    name: { en: "Kurashi Shimpo", ja: "くらし新報" },
    type: MediaType.Newspaper,
    status: PublishStatus.Published,
  });
}

describe("OutletMapper / OutletInsertMapper", () => {
  it("正常系: ドメイン → 挿入行 → ドメイン で往復し同値に戻る", () => {
    const original = sample();
    const back = outletMapper.map(outletInsertMapper.map(original) as PMediaOutletRow);

    expect(back.id).toBe("o1");
    expect(back.slug.value).toBe("kurashi-shimpo");
    expect(back.type).toBe(MediaType.Newspaper);
    expect(back.status).toBe(PublishStatus.Published);
    expect(back.equals(original)).toBe(true);
  });
});
