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
import { IssueCommandMapper } from "../mapper/issueCommand.mapper.ts";
import { IssueInputMapper } from "../mapper/issueInput.mapper.ts";
import { PublishIssueNow } from "../publishIssueNow.ts";
import type { PublishIssues } from "../publishIssues.ts";
import { InMemoryIssueRepository } from "./inMemoryIssueRepository.ts";

function makeIssue(status: PublishStatus, publishedAt: string | null): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "", ja: "" },
    status,
    publishedAt,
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

/** 配信ステップ（{@link PublishIssues}）の fake。呼ばれた id を記録し、任意で失敗させる。 */
function fakePublish(shouldThrow = false): { usecase: PublishIssues; calls: string[] } {
  const calls: string[] = [];
  const usecase = {
    execute: async (id: string) => {
      calls.push(id);
      if (shouldThrow) throw new Error("配信失敗");
    },
  } as unknown as PublishIssues;
  return { usecase, calls };
}

function build(issue: Issue | null, shouldThrow = false) {
  const repo = new InMemoryIssueRepository();
  if (issue) repo.store.set(issue.id, issue);
  const publish = fakePublish(shouldThrow);
  const usecase = new PublishIssueNow(
    repo,
    new IssueInputMapper(),
    new IssueCommandMapper(),
    publish.usecase,
  );
  return { usecase, repo, publish };
}

describe("PublishIssueNow", () => {
  it("正常系: 下書きを公開へ遷移し、公開時刻を付けて配信まで行う", async () => {
    const { usecase, repo, publish } = build(makeIssue(PublishStatus.Draft, null));
    await usecase.execute("i1", "2026-07-26T00:00:00Z");

    const saved = repo.store.get("i1");
    expect(saved?.status).toBe(PublishStatus.Published);
    expect(saved?.publishedAt).toBe("2026-07-26T00:00:00Z");
    expect(publish.calls).toEqual(["i1"]); // D1 反映へ委譲
  });

  it("正常系: 既に公開済みなら状態は変えず、公開時刻も据え置いて再配信する", async () => {
    const { usecase, repo, publish } = build(
      makeIssue(PublishStatus.Published, "2026-07-15T00:00:00Z"),
    );
    await usecase.execute("i1", "2026-07-26T00:00:00Z");

    expect(repo.store.get("i1")?.publishedAt).toBe("2026-07-15T00:00:00Z");
    expect(publish.calls).toEqual(["i1"]);
  });

  it("異常系: 配信に失敗したら公開状態を下書きへ戻す（中途半端を残さない）", async () => {
    const { usecase, repo } = build(makeIssue(PublishStatus.Draft, null), true);
    await expect(usecase.execute("i1", "2026-07-26T00:00:00Z")).rejects.toThrow(/配信失敗/);

    expect(repo.store.get("i1")?.status).toBe(PublishStatus.Draft);
  });

  it("異常系: Issue が見つからないと拒否する", async () => {
    const { usecase } = build(null);
    await expect(usecase.execute("i1", "2026-07-26T00:00:00Z")).rejects.toThrow(
      /イシューが見つかりません/,
    );
  });
});
