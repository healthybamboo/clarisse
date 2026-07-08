import type { Issue } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { IssueRow } from "../../rowTypes";
import { issueInsertMapper } from "../issueInsertMapper";
import { issueMapper } from "../issueMapper";

const sampleIssue: Issue = {
  id: "iss-1",
  slug: "yen-breaks-160",
  categoryId: "cat-business",
  title: { en: "Yen breaks 160", ja: "円、160円突破" },
  summary: { en: "…", ja: "…" },
  heroUrl: null,
  isBreaking: false,
  publishedAt: "2026-07-07T00:00:00Z",
  updatedAt: "2026-07-07T00:00:00Z",
};

describe("issue mappers", () => {
  it("round-trips issue → insert → row → domain", () => {
    const insert = issueInsertMapper.map(sampleIssue);
    const row = insert as unknown as IssueRow;
    expect(issueMapper.map(row)).toEqual(sampleIssue);
  });

  it("packs i18n title into a JSON string on insert", () => {
    expect(issueInsertMapper.map(sampleIssue).title).toBe(
      '{"en":"Yen breaks 160","ja":"円、160円突破"}',
    );
  });

  it("maps is_breaking 1 → true and null summary", () => {
    const row: IssueRow = {
      id: "x",
      slug: "x",
      categoryId: "c",
      title: '{"en":"a","ja":"あ"}',
      summary: null,
      heroUrl: null,
      isBreaking: 1,
      publishedAt: "2026-07-07T00:00:00Z",
      updatedAt: "2026-07-07T00:00:00Z",
    };
    expect(issueMapper.map(row).isBreaking).toBe(true);
    expect(issueMapper.map(row).summary).toBeNull();
  });
});
