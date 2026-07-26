import {
  CausalMap,
  deriveBucket,
  Issue,
  MediaType,
  OpinionAxis,
  OpinionMap,
  Outlet,
  PositionValue,
  PublishStatus,
  Slug,
  Stance,
} from "@clarisse/domain";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OpinionMapDetailPage } from "../OpinionMapDetailPage.tsx";

function issue(): Issue {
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
    focalEventId: "ev1",
  });
}

function outlet(id: string, ja: string): Outlet {
  return new Outlet({
    id,
    slug: new Slug(id),
    name: { en: id, ja },
    type: MediaType.Newspaper,
    status: PublishStatus.Published,
  });
}

function opinionMap(): OpinionMap {
  const pv = new PositionValue(-0.4);
  return new OpinionMap({
    id: "om1",
    eventId: "ev1",
    question: { en: "How to view the weak yen?", ja: "円安をどう見るか？" },
    axis: new OpinionAxis({
      leftPole: { en: "Fix", ja: "是正" },
      rightPole: { en: "Allow", ja: "容認" },
    }),
    stances: [
      new Stance({
        id: "st1",
        outletId: "o1",
        articleId: null,
        positionValue: pv,
        bucket: deriveBucket(pv),
        oneLine: { en: "concerned", ja: "懸念" },
        sourceUrl: "https://reuters.com/a",
      }),
    ],
    status: PublishStatus.Draft,
  });
}

describe("OpinionMapDetailPage", () => {
  const html = renderToStaticMarkup(
    <OpinionMapDetailPage
      issue={issue()}
      opinionMap={opinionMap()}
      outlets={[outlet("o1", "ロイター"), outlet("o2", "日経")]}
    />,
  );

  it("正常系: 論点・軸を編集できる入力を出す（EN/JA）", () => {
    expect(html).toContain('name="questionEn"');
    expect(html).toContain('name="questionJa"');
    expect(html).toContain('name="leftPoleEn"');
    expect(html).toContain('name="rightPoleEn"');
    expect(html).toContain("円安をどう見るか？");
  });

  it("正常系: 既存の立場行（削除つき）と、末尾に新規追加スロットを出す", () => {
    // 既存 stance0（削除チェックつき）。
    expect(html).toContain('name="stance0Id"');
    expect(html).toContain('name="stance0OutletId"');
    expect(html).toContain('name="stance0Position"');
    expect(html).toContain('name="stance0Delete"');
    // 追加スロット stance1（削除チェックは無い）。媒体選択肢を持つ。
    expect(html).toContain('name="stance1OutletId"');
    expect(html).not.toContain('name="stance1Delete"');
    expect(html).toContain("ロイター");
    expect(html).toContain("日経");
  });

  it("正常系: この意見マップ宛の保存/配信フォームを出す", () => {
    expect(html).toContain('action="/issues/i1/opinion-maps/om1"');
    expect(html).toContain('action="/issues/i1/opinion-maps/om1/publish"');
  });
});
