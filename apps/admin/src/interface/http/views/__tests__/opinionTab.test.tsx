import { CausalMap, Issue, OpinionAxis, OpinionMap, PublishStatus, Slug } from "@clarisse/domain";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OpinionTab } from "../issueEditor/OpinionTab.tsx";

function issue(focalEventId: string | null): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen", ja: "円" },
    lead: { en: "", ja: "" },
    status: PublishStatus.Draft,
    publishedAt: null,
    heroImageUrl: null,
    causalMap: new CausalMap({ nodes: [], edges: [] }),
    focalEventId,
  });
}

function opinionMap(): OpinionMap {
  return new OpinionMap({
    id: "om1",
    eventId: "ev1",
    axis: new OpinionAxis({
      leftPole: { en: "Correct", ja: "是正" },
      rightPole: { en: "Accept", ja: "容認" },
    }),
    stances: [],
    status: PublishStatus.Draft,
  });
}

describe("OpinionTab", () => {
  it("正常系: 焦点事象があれば this issue 宛の生成フォームと単一マップを出す（論点入力は無い）", () => {
    const html = renderToStaticMarkup(
      <OpinionTab issue={issue("ev1")} opinionMap={opinionMap()} aiEnabled newOpinionId="new-1" />,
    );
    // 生成は編集中の issue 宛（論点入力・トピックセレクトは無い）。
    expect(html).toContain('action="/issues/i1/opinion-maps/generate"');
    expect(html).not.toContain('name="question"');
    // 単一マップの配信フォーム。
    expect(html).toContain('action="/issues/i1/opinion-maps/om1/publish"');
  });

  it("正常系: 焦点事象が無ければ因果マップ作成を促し、生成フォームは出さない", () => {
    const html = renderToStaticMarkup(
      <OpinionTab issue={issue(null)} opinionMap={null} aiEnabled newOpinionId="new-1" />,
    );
    expect(html).toContain("焦点事象を作ってください");
    expect(html).not.toContain("opinion-maps/generate");
  });

  it("異常系: AI が使えないときは Anthropic キーの案内を出し、生成ボタンを無効化する", () => {
    const html = renderToStaticMarkup(
      <OpinionTab issue={issue("ev1")} opinionMap={null} aiEnabled={false} newOpinionId="new-1" />,
    );
    expect(html).toContain("Anthropic の API キーが必要");
    expect(html).toContain("disabled");
  });
});
