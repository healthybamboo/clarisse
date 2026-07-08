import { describe, expect, it } from "vitest";
import { isValidSlug } from "../slug";

describe("isValidSlug", () => {
  it("accepts lowercase alphanumeric with single hyphen separators", () => {
    expect(isValidSlug("yen-breaks-160")).toBe(true);
    expect(isValidSlug("business")).toBe(true);
    expect(isValidSlug("a1")).toBe(true);
  });

  it("rejects uppercase, underscores, and other symbols", () => {
    expect(isValidSlug("Yen_160")).toBe(false);
    expect(isValidSlug("yen 160")).toBe(false);
    expect(isValidSlug("yen.160")).toBe(false);
  });

  it("rejects leading, trailing, or doubled hyphens and empty input", () => {
    expect(isValidSlug("-yen")).toBe(false);
    expect(isValidSlug("yen-")).toBe(false);
    expect(isValidSlug("yen--160")).toBe(false);
    expect(isValidSlug("")).toBe(false);
  });
});
