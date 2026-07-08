import type { AuthoredIssue } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { publishPayloadMapper } from "../publishPayloadMapper";

function authored(over: Partial<AuthoredIssue>): AuthoredIssue {
  return {
    id: "id",
    slug: "slug",
    category: "business",
    titleEn: "Yen",
    titleJa: "円",
    summaryEn: null,
    summaryJa: null,
    publishedAt: "2026-07-07 09:12:00",
    updatedAt: "2026-07-07 09:30:00",
    createdAt: "2026-07-07 09:12:00",
    ...over,
  };
}

describe("PublishPayloadMapper", () => {
  it("folds i18n, normalizes time to ISO 8601 UTC, and derives category id", () => {
    const { categories, issues } = publishPayloadMapper.map([authored({})]);
    expect(issues[0].title).toEqual({ en: "Yen", ja: "円" });
    expect(issues[0].categoryId).toBe("cat-business");
    expect(issues[0].publishedAt).toBe("2026-07-07T09:12:00Z");
    expect(categories[0]).toMatchObject({ id: "cat-business", slug: "business" });
  });

  it("dedupes categories across issues sharing a category", () => {
    const { categories } = publishPayloadMapper.map([
      authored({ id: "a", slug: "a" }),
      authored({ id: "b", slug: "b" }),
    ]);
    expect(categories).toHaveLength(1);
  });
});
