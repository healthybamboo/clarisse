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
import { renderIssueEditor } from "../issueEditorPage.ts";
import { issueToInputJson } from "../issueSerialize.ts";
import { renderIssuesList } from "../issuesListPage.ts";

function sample(): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Published,
    publishedAt: "2026-07-15T00:00:00Z",
    causalMap: new CausalMap({
      nodes: [
        new CausalNode({
          id: "focal",
          position: NodePosition.Focal,
          title: { en: "F", ja: "焦点" },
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

describe("renderIssuesList", () => {
  it("正常系: 各 Issue に Edit と Publish の導線を出す", () => {
    const html = renderIssuesList([sample()]);
    expect(html).toContain("/issues/i1/edit");
    expect(html).toContain('action="/issues/i1/publish"');
    expect(html).toContain("yen-160");
    expect(html).toContain("PUBLISHED");
    expect(html).toContain("/issues/new");
  });

  it("正常系: 空なら案内文を出す", () => {
    expect(renderIssuesList([])).toContain("まだ Issue がありません");
  });

  it("正常系: flash メッセージを表示する", () => {
    expect(renderIssuesList([], "published i1")).toContain("published i1");
  });

  it("異常系: HTML をエスケープする（XSS 対策）", () => {
    const html = renderIssuesList([], "<script>alert(1)</script>");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("renderIssueEditor", () => {
  it("正常系: 作成モードでテンプレJSONと POST 先を出す", () => {
    const html = renderIssueEditor({ mode: "create", action: "/issues", jsonText: "{}" });
    expect(html).toContain('action="/issues"');
    expect(html).toContain('name="payload"');
    expect(html).toContain("New Issue");
  });

  it("正常系: 編集モードでエラーを表示する", () => {
    const html = renderIssueEditor({
      mode: "edit",
      action: "/issues/i1",
      jsonText: "{}",
      error: "focal-count",
    });
    expect(html).toContain("focal-count");
    expect(html).toContain('action="/issues/i1"');
  });
});

describe("issueToInputJson", () => {
  it("正常系: VO を素の値へ戻した入力 JSON を作る", () => {
    const json = JSON.parse(issueToInputJson(sample()));
    expect(json.slug).toBe("yen-160");
    expect(json.status).toBe("PUBLISHED");
    expect(json.causalMap.nodes[0].confidence).toBe(90);
    expect(json.causalMap.nodes[0].position).toBe("FOCAL");
  });
});
