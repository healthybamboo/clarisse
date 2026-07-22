import { EpistemicLabel, NodePosition, PublishStatus } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { IssueMetaCommand } from "../../issueMetaCommand.ts";
import { IssueDraftMapper } from "../issueDraft.mapper.ts";
import { IssueInputMapper } from "../issueInput.mapper.ts";

function meta(): IssueMetaCommand {
  return {
    id: "i1",
    slug: "yen-160",
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Draft,
    publishedAt: null,
  };
}

describe("IssueDraftMapper", () => {
  const mapper = new IssueDraftMapper();

  it("正常系: 焦点ノードをちょうど 1 つ持つ作成コマンドを組み立てる", () => {
    const command = mapper.map(meta(), "n1");
    expect(command.causalMap.nodes).toHaveLength(1);
    expect(command.causalMap.nodes[0].id).toBe("n1");
    expect(command.causalMap.nodes[0].position).toBe(NodePosition.Focal);
    expect(command.causalMap.nodes[0].label).toBe(EpistemicLabel.Fact);
    expect(command.causalMap.edges).toHaveLength(0);
  });

  it("正常系: 焦点ノードの見出し・説明にメタの見出し・リードを写す", () => {
    const command = mapper.map(meta(), "n1");
    expect(command.causalMap.nodes[0].title).toEqual({ en: "Yen 160", ja: "円160円" });
    expect(command.causalMap.nodes[0].description).toEqual({ en: "lead", ja: "リード" });
  });

  it("正常系: メタの各項目をそのまま引き継ぐ", () => {
    const command = mapper.map({ ...meta(), status: PublishStatus.Published }, "n1");
    expect(command.id).toBe("i1");
    expect(command.slug).toBe("yen-160");
    expect(command.categoryId).toBe("c1");
    expect(command.status).toBe(PublishStatus.Published);
    expect(command.publishedAt).toBeNull();
  });

  it("正常系: 出来上がったコマンドはドメイン不変条件を満たす", () => {
    const issue = new IssueInputMapper().map(mapper.map(meta(), "n1"));
    expect(issue.isValid()).toBe(true);
  });

  it("異常系: 英語見出しが空だと不変条件を満たさない", () => {
    const command = mapper.map({ ...meta(), title: { en: "", ja: "円" } }, "n1");
    expect(new IssueInputMapper().map(command).isValid()).toBe(false);
  });
});
