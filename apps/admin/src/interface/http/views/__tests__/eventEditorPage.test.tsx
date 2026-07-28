import {
  Category,
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  Event,
  Issue,
  NodePosition,
  PublishStatus,
  Slug,
} from "@clarisse/domain";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EventEditorPage } from "../EventEditorPage.tsx";
import type { EditorGraph } from "../issueEditor/editorGraph.viewModel.ts";

const NEW_NODE_IDS = { cause: "new-cause", future: "new-future" };

function focalEvent(): Event {
  return new Event({
    id: "ev-1",
    slug: new Slug("taiwan-strait"),
    title: { en: "Taiwan strait tension", ja: "台湾海峡の緊張" },
    description: { en: "lead", ja: "リード" },
    confidence: new Confidence(88),
    label: EpistemicLabel.Fact,
    status: PublishStatus.Draft,
    occurredAt: null,
  });
}

function category(): Category {
  return new Category({
    id: "c1",
    slug: new Slug("econ"),
    name: { en: "Economy", ja: "経済" },
    colorToken: "cat-econ",
    status: PublishStatus.Published,
  });
}

function graph(): EditorGraph {
  return {
    nodes: [
      {
        id: "ev-1",
        position: NodePosition.Focal,
        title: { en: "Taiwan strait tension", ja: "台湾海峡の緊張" },
        description: { en: "", ja: "" },
        confidence: 88,
        label: EpistemicLabel.Fact,
        parentId: null,
        order: 0,
      },
      {
        id: "cause1",
        position: NodePosition.Cause,
        title: { en: "cause", ja: "原因" },
        description: { en: "", ja: "" },
        confidence: 60,
        label: EpistemicLabel.Fact,
        parentId: "ev-1",
        order: 0,
      },
    ],
    edges: [{ id: "ln-cause1", fromNodeId: "cause1", toNodeId: "ev-1", weight: 0.8 }],
  };
}

function render(
  overrides: {
    focusedIssues?: Issue[];
    categories?: Category[];
    linkQuery?: string;
    linkResults?: Event[];
  } = {},
): string {
  return renderToStaticMarkup(
    <EventEditorPage
      focal={focalEvent()}
      graph={graph()}
      categories={overrides.categories ?? [category()]}
      focusedIssues={overrides.focusedIssues ?? []}
      newIssueId="new-issue"
      newNodeIds={NEW_NODE_IDS}
      newEdgeId="new-edge"
      aiEnabled
      linkQuery={overrides.linkQuery}
      linkResults={overrides.linkResults}
    />,
  );
}

/** リンク候補として出す既存事象。 */
function otherEvent(): Event {
  return new Event({
    id: "ev-2",
    slug: new Slug("boj-decision"),
    title: { en: "BOJ decision", ja: "日銀の決定" },
    description: { en: "", ja: "" },
    confidence: new Confidence(70),
    label: EpistemicLabel.Fact,
    status: PublishStatus.Draft,
    occurredAt: null,
  });
}

describe("EventEditorPage", () => {
  it("正常系: まだ記事（イシュー）ではないことを画面で説明する", () => {
    const html = render();
    expect(html).toContain("まだ記事（イシュー）ではありません");
    expect(html).toContain("イシュー（記事）はまだ作られていません");
  });

  it("正常系: 編集フォームの宛先が /events/<id> になる（イシューの URL は出さない）", () => {
    const html = render();
    expect(html).toContain('action="/events/ev-1/nodes"');
    expect(html).toContain('action="/events/ev-1/expand"');
    expect(html).toContain('action="/events/ev-1/edit"');
    expect(html).toContain('href="/events/ev-1/edit?tab=causal&amp;node=cause1"');
    expect(html).not.toContain("/issues/ev-1/");
  });

  it("正常系: 既存事象の検索結果からこの地図へリンクできる", () => {
    const html = render({ linkQuery: "boj", linkResults: [otherEvent()] });
    expect(html).toContain('action="/events/ev-1/link-event"');
    expect(html).toContain("boj-decision");
  });

  it("正常系: 抜き出しはカテゴリを選んで POST し、繋がったままであることを説明する", () => {
    const html = render();
    expect(html).toContain('action="/events/ev-1/extract-issue"');
    expect(html).toContain('value="new-issue"');
    expect(html).toContain("経済");
    expect(html).toContain("繋がったまま");
  });

  it("正常系: 既にこの事象を焦点にしているイシューへの導線を出す", () => {
    const issue = new Issue({
      id: "i1",
      slug: new Slug("taiwan-strait-tension"),
      categoryId: "c1",
      focalEventId: "ev-1",
      title: { en: "Taiwan", ja: "台湾" },
      lead: { en: "", ja: "" },
      status: PublishStatus.Draft,
      publishedAt: null,
      heroImageUrl: null,
      causalMap: new CausalMap({
        nodes: [
          new CausalNode({
            id: "ev-1",
            position: NodePosition.Focal,
            title: { en: "Taiwan", ja: "台湾" },
            description: { en: "", ja: "" },
            confidence: new Confidence(88),
            label: EpistemicLabel.Fact,
            parentId: null,
            order: 0,
          }),
        ],
        edges: [],
      }),
    });

    const html = render({ focusedIssues: [issue] });

    expect(html).toContain("既にイシューになっています");
    expect(html).toContain('href="/issues/i1/edit?tab=causal"');
  });

  it("異常系: カテゴリが 1 件も無ければ抜き出しフォームを出さない", () => {
    const html = render({ categories: [] });
    expect(html).not.toContain('action="/events/ev-1/extract-issue"');
    expect(html).toContain("カテゴリが必要です");
  });
});
