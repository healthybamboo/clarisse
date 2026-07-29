import { CausalMap, Issue, OpinionAxis, OpinionMap, PublishStatus, Slug } from "@clarisse/domain";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  DeliveryState,
  type DeliveryStatus,
} from "../../../../application/delivery/deliveryStatus.ts";
import { OpinionTab } from "../issueEditor/OpinionTab.tsx";

/** 配信状態の fake を作る。 */
function delivery(state: DeliveryState): DeliveryStatus {
  return {
    state,
    updatedAt: "2026-07-29T10:00:00Z",
    lastPublishedAt: state === DeliveryState.Undelivered ? null : "2026-07-29T09:00:00Z",
  };
}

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

  it("正常系: 生成フォームは主操作と控えめな副操作（バックグラウンド）を縦に分ける", () => {
    const html = renderToStaticMarkup(
      <OpinionTab issue={issue("ev1")} opinionMap={null} aiEnabled newOpinionId="new-1" />,
    );
    expect(html).toContain('class="genactions"');
    expect(html).toContain('class="genactions-alt"');
    // 押せる導線は減らさない（同期生成とバックグラウンド生成の両方が残る）。
    expect(html).toContain("意見マップを生成する");
    expect(html).toContain('name="mode" value="background"');
    // バックグラウンドは控えめなゴーストボタンで、説明を直下に添える。
    expect(html).toMatch(/class="btn btn--ghost btn--sm"[^>]*name="mode"/);
    expect(html).toContain("待てないときはこちら");
  });

  it("正常系: 意見マップが未適用なら配信バッジを出す", () => {
    const html = renderToStaticMarkup(
      <OpinionTab
        issue={issue("ev1")}
        opinionMap={opinionMap()}
        delivery={delivery(DeliveryState.Stale)}
        aiEnabled
        newOpinionId="new-1"
      />,
    );
    expect(html).toContain("未適用（要再配信）");
  });

  it("正常系: 意見マップが適用済みならバッジが「適用済み」になる", () => {
    const html = renderToStaticMarkup(
      <OpinionTab
        issue={issue("ev1")}
        opinionMap={opinionMap()}
        delivery={delivery(DeliveryState.UpToDate)}
        aiEnabled
        newOpinionId="new-1"
      />,
    );
    expect(html).toContain("適用済み");
    expect(html).not.toContain("未適用（要再配信）");
  });

  it("正常系: 配信状態が未取得ならバッジを出さない", () => {
    const html = renderToStaticMarkup(
      <OpinionTab issue={issue("ev1")} opinionMap={opinionMap()} aiEnabled newOpinionId="new-1" />,
    );
    expect(html).not.toContain("適用済み");
    expect(html).not.toContain("未適用");
  });

  it("異常系: AI が使えないときは Anthropic キーの案内を出し、生成ボタンを無効化する", () => {
    const html = renderToStaticMarkup(
      <OpinionTab issue={issue("ev1")} opinionMap={null} aiEnabled={false} newOpinionId="new-1" />,
    );
    expect(html).toContain("Anthropic の API キーが必要");
    expect(html).toContain("disabled");
  });
});
