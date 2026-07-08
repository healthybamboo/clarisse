import type { NewAuthoredIssue } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { NewIssueRowMapper } from "../newIssueRowMapper.ts";

const input: NewAuthoredIssue = {
  slug: "yen-breaks-160",
  category: "business",
  titleEn: "Yen",
  titleJa: "円",
  summaryEn: null,
  summaryJa: null,
};

describe("NewIssueRowMapper", () => {
  it("builds an insert row from (input, id); times default in DB", () => {
    const row = new NewIssueRowMapper().map(input, "the-id");
    expect(row).toEqual({
      id: "the-id",
      slug: "yen-breaks-160",
      category: "business",
      titleEn: "Yen",
      titleJa: "円",
      summaryEn: null,
      summaryJa: null,
    });
  });
});
