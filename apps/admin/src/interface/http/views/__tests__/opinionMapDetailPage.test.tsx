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
  RegionCode,
  Slug,
  Stance,
} from "@clarisse/domain";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  DeliveryState,
  type DeliveryStatus,
} from "../../../../application/delivery/deliveryStatus.ts";
import { OpinionMapDetailPage } from "../OpinionMapDetailPage.tsx";

/** 配信状態の fake を作る。 */
function delivery(state: DeliveryState): DeliveryStatus {
  return {
    state,
    updatedAt: "2026-07-29T10:00:00Z",
    lastPublishedAt: state === DeliveryState.Undelivered ? null : "2026-07-29T09:00:00Z",
  };
}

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
    regionCode: RegionCode.International,
    status: PublishStatus.Published,
  });
}

function opinionMap(): OpinionMap {
  const pv = new PositionValue(-0.4);
  return new OpinionMap({
    id: "om1",
    eventId: "ev1",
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

  it("正常系: 軸を編集できる入力を出す（EN/JA。論点入力は無い）", () => {
    expect(html).not.toContain('name="questionEn"');
    expect(html).toContain('name="leftPoleEn"');
    expect(html).toContain('name="rightPoleEn"');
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

  it("正常系: i18n の各入力に EN/JA のラベルを添える", () => {
    // 上が English・下が 日本語（並びは .i18n の CSS が縦積みにする）。
    expect(html).toContain('<span class="lg">EN</span>');
    expect(html).toContain('<span class="lg">JA</span>');
    expect(html).toContain('aria-label="左極 English"');
    expect(html).toContain('aria-label="一言 日本語"');
  });

  it("正常系: 未適用なら配信バッジを出す", () => {
    const stale = renderToStaticMarkup(
      <OpinionMapDetailPage
        issue={issue()}
        opinionMap={opinionMap()}
        outlets={[]}
        delivery={delivery(DeliveryState.Stale)}
      />,
    );
    expect(stale).toContain("未適用（要再配信）");
  });

  it("正常系: 適用済みならバッジが「適用済み」になり、未適用の表記は出ない", () => {
    const upToDate = renderToStaticMarkup(
      <OpinionMapDetailPage
        issue={issue()}
        opinionMap={opinionMap()}
        outlets={[]}
        delivery={delivery(DeliveryState.UpToDate)}
      />,
    );
    expect(upToDate).toContain("適用済み");
    expect(upToDate).not.toContain("未適用（要再配信）");
  });

  it("正常系: 配信状態が未取得ならバッジを出さない", () => {
    expect(html).not.toContain("適用済み");
    expect(html).not.toContain("未適用");
  });

  it("正常系: 末尾の操作列は子を伸ばす .frow を使わない（ボタンは内容なりの幅）", () => {
    // 保存/戻るを包む直前の div が frow だと、ボタンが横幅を等分してしまう。
    expect(html).toMatch(/formActions[^"]*">\s*<button[^>]*>意見マップを保存<\/button>/);
    expect(html).not.toMatch(/class="frow">\s*<button/);
  });
});
