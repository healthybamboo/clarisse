import { describe, expect, it } from "vitest";
import type { IssueRow } from "../../schema.ts";
import { AuthoredIssueMapper } from "../authoredIssueMapper.ts";

describe("AuthoredIssueMapper", () => {
  it("maps a MariaDB row to AuthoredIssue (camelCase, times as-is)", () => {
    const row: IssueRow = {
      id: "id-1",
      slug: "yen-breaks-160",
      category: "business",
      titleEn: "Yen",
      titleJa: "円",
      summaryEn: null,
      summaryJa: null,
      publishedAt: "2026-07-07 09:12:00",
      updatedAt: "2026-07-07 09:30:00",
      createdAt: "2026-07-07 09:12:00",
    };
    expect(new AuthoredIssueMapper().map(row)).toEqual({
      id: "id-1",
      slug: "yen-breaks-160",
      category: "business",
      titleEn: "Yen",
      titleJa: "円",
      summaryEn: null,
      summaryJa: null,
      publishedAt: "2026-07-07 09:12:00",
      updatedAt: "2026-07-07 09:30:00",
      createdAt: "2026-07-07 09:12:00",
    });
  });
});
