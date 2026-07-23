import "reflect-metadata";
import { EpistemicLabel, NodePosition, PublishStatus } from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { CreateIssue } from "../createIssue.ts";
import { IssueInputMapper } from "../mapper/issueInput.mapper.ts";
import type { NewIssueCommand } from "../newIssueCommand.ts";
import { UpdateIssue } from "../updateIssue.ts";
import { InMemoryIssueRepository } from "./inMemoryIssueRepository.ts";

function input(): NewIssueCommand {
  return {
    id: "i1",
    slug: "yen-160",
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Draft,
    publishedAt: null,
    heroImageUrl: null,
    causalMap: {
      nodes: [
        {
          id: "n-focal",
          position: NodePosition.Focal,
          title: { en: "Focal", ja: "焦点" },
          description: { en: "", ja: "" },
          confidence: 90,
          label: EpistemicLabel.Fact,
          parentId: null,
          order: 0,
        },
      ],
      edges: [],
    },
  };
}

describe("UpdateIssue", () => {
  let repo: InMemoryIssueRepository;
  let create: CreateIssue;
  let update: UpdateIssue;

  beforeEach(() => {
    repo = new InMemoryIssueRepository();
    const c = container.createChildContainer();
    c.register(TOKENS.ISSUE_REPOSITORY, { useValue: repo });
    c.register(TOKENS.ISSUE_INPUT_MAPPER, { useClass: IssueInputMapper });
    create = c.resolve(CreateIssue);
    update = c.resolve(UpdateIssue);
  });

  it("正常系: 既存 Issue を更新して保存する", async () => {
    await create.execute(input());
    const updated = { ...input(), slug: "yen-160-updated", status: PublishStatus.Published };
    const result = await update.execute(updated);
    expect(result.slug.value).toBe("yen-160-updated");
    expect((await repo.findById("i1"))?.status).toBe(PublishStatus.Published);
  });

  it("異常系: 対象が存在しないと拒否する（保存しない）", async () => {
    await expect(update.execute(input())).rejects.toThrow(/not found/);
    expect(repo.store.size).toBe(0);
  });
});
