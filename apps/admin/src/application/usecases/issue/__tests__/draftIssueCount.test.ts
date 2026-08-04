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
import { countDraftIssues } from "../draftIssueCount.ts";

/**
 * 焦点ノード 1 つの妥当な Issue（公開状態だけを変える）。
 * @param id - Issue の ID（slug にも使う）。
 * @param status - 公開状態。
 * @returns 妥当な {@link Issue}。
 */
function issue(id: string, status: PublishStatus): Issue {
  return new Issue({
    id,
    slug: new Slug(`topic-${id}`),
    categoryId: "c1",
    title: { en: "t", ja: "見出し" },
    lead: { en: "lead", ja: "リード" },
    status,
    publishedAt: null,
    heroImageUrl: null,
    causalMap: new CausalMap({
      nodes: [
        new CausalNode({
          id: `${id}-focal`,
          position: NodePosition.Focal,
          title: { en: "f", ja: "焦点" },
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

describe("countDraftIssues", () => {
  it("正常系: 下書きだけを数える（公開済み・アーカイブは数えない）", () => {
    const issues = [
      issue("a", PublishStatus.Draft),
      issue("b", PublishStatus.Published),
      issue("c", PublishStatus.Draft),
      issue("d", PublishStatus.Archived),
    ];

    // バッジは「手を入れる必要があるものが何件あるか」を表す。総件数（4）にしてはいけない。
    expect(countDraftIssues(issues)).toBe(2);
  });

  it("正常系: 下書きが 1 件も無ければ 0 を返す", () => {
    expect(countDraftIssues([issue("a", PublishStatus.Published)])).toBe(0);
    expect(countDraftIssues([])).toBe(0);
  });
});
