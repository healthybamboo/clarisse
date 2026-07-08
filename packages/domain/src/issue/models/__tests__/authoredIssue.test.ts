import { describe, expect, it } from "vitest";
import { assertValidNewIssue, IssueValidationError, type NewAuthoredIssue } from "../authoredIssue";

const valid: NewAuthoredIssue = {
  slug: "yen-breaks-160",
  category: "business",
  titleEn: "Yen breaks 160",
  titleJa: "円が160を突破",
  summaryEn: null,
  summaryJa: null,
};

describe("assertValidNewIssue", () => {
  it("passes a valid input without throwing", () => {
    expect(() => assertValidNewIssue(valid)).not.toThrow();
  });

  it("rejects a slug that violates the allowed form", () => {
    expect(() => assertValidNewIssue({ ...valid, slug: "Bad Slug" })).toThrow(IssueValidationError);
  });

  it("rejects a blank title in either locale", () => {
    expect(() => assertValidNewIssue({ ...valid, titleEn: "  " })).toThrow(IssueValidationError);
    expect(() => assertValidNewIssue({ ...valid, titleJa: "" })).toThrow(IssueValidationError);
  });

  it("rejects a blank category", () => {
    expect(() => assertValidNewIssue({ ...valid, category: " " })).toThrow(IssueValidationError);
  });
});
