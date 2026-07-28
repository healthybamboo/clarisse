import {
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  Issue,
  NodePosition,
  PublishStatus,
  Slug,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { IssuePublisher } from "../../../ports/issuePublisher.ts";
import { IssueCommandMapper } from "../mapper/issueCommand.mapper.ts";
import { IssueInputMapper } from "../mapper/issueInput.mapper.ts";
import { UnpublishIssue } from "../unpublishIssue.ts";
import { InMemoryIssueRepository } from "./inMemoryIssueRepository.ts";

function makeIssue(status: PublishStatus): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "", ja: "" },
    status,
    publishedAt: "2026-07-15T00:00:00Z",
    heroImageUrl: null,
    causalMap: new CausalMap({
      nodes: [
        new CausalNode({
          id: "focal",
          position: NodePosition.Focal,
          title: { en: "f", ja: "f" },
          description: { en: "", ja: "" },
          confidence: new Confidence(90),
          label: EpistemicLabel.Fact,
          parentId: null,
          order: 0,
        }),
      ],
      edges: [],
    }),
  });
}

/** D1 除去を記録する {@link IssuePublisher} の spy。 */
class SpyPublisher implements IssuePublisher {
  unpublished: string[] = [];
  async publish(): Promise<void> {}
  async unpublish(issueId: string): Promise<void> {
    this.unpublished.push(issueId);
  }
}

function build(issue: Issue | null) {
  const repo = new InMemoryIssueRepository();
  if (issue) repo.store.set(issue.id, issue);
  const publisher = new SpyPublisher();
  const usecase = new UnpublishIssue(
    repo,
    new IssueInputMapper(),
    new IssueCommandMapper(),
    publisher,
  );
  return { usecase, repo, publisher };
}

describe("UnpublishIssue", () => {
  it("正常系: 公開中を下書きへ戻し、D1 から取り下げる", async () => {
    const { usecase, repo, publisher } = build(makeIssue(PublishStatus.Published));
    await usecase.execute("i1");

    expect(repo.store.get("i1")?.status).toBe(PublishStatus.Draft);
    expect(publisher.unpublished).toEqual(["i1"]);
  });

  it("正常系: 既に下書きでも D1 からの取り下げは冪等に行う", async () => {
    const { usecase, publisher } = build(makeIssue(PublishStatus.Draft));
    await usecase.execute("i1");

    expect(publisher.unpublished).toEqual(["i1"]);
  });

  it("正常系: 取り下げると最終適用日時がクリアされ「未配信」へ戻る", async () => {
    const { usecase, repo } = build(makeIssue(PublishStatus.Published));
    await repo.markPublished("i1", "2026-07-29T10:00:00Z");

    await usecase.execute("i1");

    expect((await repo.findDeliveryRecord("i1"))?.lastPublishedAt).toBeNull();
  });

  it("異常系: Issue が見つからないと拒否する", async () => {
    const { usecase } = build(null);
    await expect(usecase.execute("i1")).rejects.toThrow(/イシューが見つかりません/);
  });
});
