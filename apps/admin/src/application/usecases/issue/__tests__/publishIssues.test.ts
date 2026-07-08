import type {
  AuthoredIssue,
  IssuePublisher,
  IssueRepository,
  NewAuthoredIssue,
} from "@clarisse/domain";
import { container } from "tsyringe";
import { describe, expect, it } from "vitest";
import { Tokens } from "../../../../di/tokens.ts";
import { PublishIssues } from "../publishIssues.ts";

function authored(id: string): AuthoredIssue {
  return {
    id,
    slug: `slug-${id}`,
    category: "news",
    titleEn: "t",
    titleJa: "た",
    summaryEn: null,
    summaryJa: null,
    publishedAt: "2026-07-07T00:00:00Z",
    updatedAt: "2026-07-07T00:00:00Z",
    createdAt: "2026-07-07T00:00:00Z",
  };
}

class FakeRepo implements IssueRepository {
  constructor(private readonly items: AuthoredIssue[]) {}
  list(): Promise<AuthoredIssue[]> {
    return Promise.resolve(this.items);
  }
  create(_: NewAuthoredIssue): Promise<string> {
    return Promise.resolve("x");
  }
}

class FakePublisher implements IssuePublisher {
  received: AuthoredIssue[] | null = null;
  publishAll(issues: AuthoredIssue[]): Promise<number> {
    this.received = issues;
    return Promise.resolve(issues.length);
  }
}

describe("PublishIssues", () => {
  it("passes every repo issue to the publisher and returns the count", async () => {
    const repo = new FakeRepo([authored("1"), authored("2")]);
    const publisher = new FakePublisher();
    const count = await new PublishIssues(repo, publisher).execute();
    expect(count).toBe(2);
    expect(publisher.received?.map((i) => i.id)).toEqual(["1", "2"]);
  });

  it("returns 0 when there is nothing to publish", async () => {
    const publisher = new FakePublisher();
    const count = await new PublishIssues(new FakeRepo([]), publisher).execute();
    expect(count).toBe(0);
  });

  it("resolves from a DI child container with fakes registered on the tokens", async () => {
    const publisher = new FakePublisher();
    const child = container.createChildContainer();
    child.register(Tokens.issueRepository, { useValue: new FakeRepo([authored("1")]) });
    child.register(Tokens.issuePublisher, { useValue: publisher });
    const count = await child.resolve(PublishIssues).execute();
    expect(count).toBe(1);
    expect(publisher.received?.map((i) => i.id)).toEqual(["1"]);
  });
});
