import {
  Confidence,
  EpistemicLabel,
  InvalidConfidenceError,
  InvalidSlugError,
  NodePosition,
  PublishStatus,
  Slug,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { NewIssueCommand } from "../../newIssueCommand.ts";
import { IssueInputMapper } from "../issueInput.mapper.ts";

const mapper = new IssueInputMapper();

function validInput(): NewIssueCommand {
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

describe("IssueInputMapper (入力 → Issue)", () => {
  it("正常系: 検証済み入力からドメイン Issue を組み立てる（VO/enum を復元）", () => {
    const issue = mapper.map(validInput());
    expect(issue.id).toBe("i1");
    expect(issue.slug).toBeInstanceOf(Slug);
    expect(issue.slug.value).toBe("yen-160");
    expect(issue.status).toBe(PublishStatus.Draft);
    expect(issue.title).toEqual({ en: "Yen 160", ja: "円160円" });
    const focal = issue.causalMap.nodes[0];
    expect(focal?.confidence).toBeInstanceOf(Confidence);
    expect(focal?.confidence.value).toBe(90);
    expect(issue.isValid()).toBe(true);
  });

  it("異常系: 不正な slug は Slug.of が InvalidSlugError を送出する（境界検証）", () => {
    expect(() => mapper.map({ ...validInput(), slug: "Bad Slug" })).toThrow(InvalidSlugError);
  });

  it("異常系: 範囲外の confidence は Confidence.of が InvalidConfidenceError を送出する", () => {
    const input = validInput();
    input.causalMap.nodes = input.causalMap.nodes.map((n) => ({ ...n, confidence: 150 }));
    expect(() => mapper.map(input)).toThrow(InvalidConfidenceError);
  });
});
