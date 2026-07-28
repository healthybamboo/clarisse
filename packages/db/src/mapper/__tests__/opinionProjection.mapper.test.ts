import {
  MediaType,
  OpinionAxis,
  OpinionMap,
  Outlet,
  PositionValue,
  PublishStatus,
  RegionCode,
  Slug,
  Stance,
  StanceBucket,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { ContestedPointMapper } from "../contestedPoint.mapper";
import { OpinionMapInsertMapper } from "../opinionMapInsert.mapper";
import { OpinionStanceViewMapper } from "../opinionStanceView.mapper";

function stance(id: string, value: number, bucket: StanceBucket): Stance {
  return new Stance({
    id,
    outletId: `o-${id}`,
    articleId: null,
    positionValue: new PositionValue(value),
    bucket,
    oneLine: { en: `line ${id}`, ja: `一言 ${id}` },
    sourceUrl: `https://example.com/${id}`,
  });
}

const ISSUE_TITLE = { en: "Should the BOJ intervene?", ja: "日銀は介入すべきか？" };

function opinionMap(stances: Stance[]): OpinionMap {
  return new OpinionMap({
    id: "om1",
    eventId: "t1",
    axis: new OpinionAxis({
      leftPole: { en: "Fix", ja: "是正" },
      rightPole: { en: "Accept", ja: "容認" },
    }),
    stances,
    status: PublishStatus.Published,
  });
}

describe("OpinionMapInsertMapper", () => {
  it("正常系: 軸の両極を i18n JSON に畳んで p_opinion_map 行にする（question は持たない）", () => {
    const insert = new OpinionMapInsertMapper().map(opinionMap([]));
    expect(insert).toEqual({
      id: "om1",
      eventId: "t1",
      leftPole: '{"en":"Fix","ja":"是正"}',
      rightPole: '{"en":"Accept","ja":"容認"}',
    });
  });
});

describe("OpinionStanceViewMapper", () => {
  it("正常系: 立場＋媒体を v_opinion_stance 行へ非正規化する（名称/種別を焼き込む）", () => {
    const outlet = new Outlet({
      id: "o-s1",
      slug: new Slug("wire-news"),
      name: { en: "Wire News", ja: "通信社ニュース" },
      type: MediaType.WireService,
      regionCode: RegionCode.International,
      status: PublishStatus.Published,
    });
    const insert = new OpinionStanceViewMapper().map({
      stance: stance("s1", -0.6, StanceBucket.Left),
      outlet,
      opinionMapId: "om1",
    });
    expect(insert).toEqual({
      id: "s1",
      opinionMapId: "om1",
      mediaOutletId: "o-s1",
      outletName: '{"en":"Wire News","ja":"通信社ニュース"}',
      outletType: "WIRE_SERVICE",
      outletRegionCode: "INTL",
      positionValue: -0.6,
      bucket: "LEFT",
      oneLine: '{"en":"line s1","ja":"一言 s1"}',
      sourceUrl: "https://example.com/s1",
      articleId: null,
    });
  });
});

describe("ContestedPointMapper", () => {
  it("正常系: 立場のバケットを集計して割合と件数を焼き込む", () => {
    const map = opinionMap([
      stance("s1", -0.6, StanceBucket.Left),
      stance("s2", -0.5, StanceBucket.Left),
      stance("s3", 0.0, StanceBucket.Neutral),
      stance("s4", 0.7, StanceBucket.Right),
    ]);
    const insert = new ContestedPointMapper().map(map, ISSUE_TITLE);
    expect(insert).toEqual({
      opinionMapId: "om1",
      eventId: "t1",
      title: '{"en":"Should the BOJ intervene?","ja":"日銀は介入すべきか？"}',
      leftRatio: 0.5,
      neutralRatio: 0.25,
      rightRatio: 0.25,
      analyzedCount: 4,
    });
  });

  it("正常系: 立場が無ければ割合 0・件数 0", () => {
    const insert = new ContestedPointMapper().map(opinionMap([]), ISSUE_TITLE);
    expect(insert.leftRatio).toBe(0);
    expect(insert.neutralRatio).toBe(0);
    expect(insert.rightRatio).toBe(0);
    expect(insert.analyzedCount).toBe(0);
  });
});
