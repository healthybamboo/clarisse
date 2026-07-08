import type { AuthoredIssue, IssueRepository, NewAuthoredIssue } from "@clarisse/domain";
import { IssueValidationError } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { CreateIssue } from "../createIssue.ts";

class SpyRepo implements IssueRepository {
  created: NewAuthoredIssue | null = null;
  list(): Promise<AuthoredIssue[]> {
    return Promise.resolve([]);
  }
  create(input: NewAuthoredIssue): Promise<string> {
    this.created = input;
    return Promise.resolve("new-id");
  }
}

const valid: NewAuthoredIssue = {
  slug: "yen-breaks-160",
  category: "business",
  titleEn: "Yen",
  titleJa: "円",
  summaryEn: null,
  summaryJa: null,
};

describe("CreateIssue", () => {
  it("persists a valid issue and returns the new id", async () => {
    const repo = new SpyRepo();
    const id = await new CreateIssue(repo).execute(valid);
    expect(id).toBe("new-id");
    expect(repo.created?.slug).toBe("yen-breaks-160");
  });

  it("rejects an invalid slug without touching the repository", async () => {
    const repo = new SpyRepo();
    await expect(
      new CreateIssue(repo).execute({ ...valid, slug: "Bad Slug" }),
    ).rejects.toBeInstanceOf(IssueValidationError);
    expect(repo.created).toBeNull();
  });

  it("rejects a missing title", async () => {
    const repo = new SpyRepo();
    await expect(new CreateIssue(repo).execute({ ...valid, titleJa: "  " })).rejects.toBeInstanceOf(
      IssueValidationError,
    );
  });
});
