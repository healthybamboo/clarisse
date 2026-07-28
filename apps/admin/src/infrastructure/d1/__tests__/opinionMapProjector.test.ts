import {
  ContestedPointMapper,
  OpinionMapInsertMapper,
  OpinionStanceViewMapper,
  OutletInsertMapper,
  StanceInsertMapper,
} from "@clarisse/db";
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
import { OpinionMapProjector } from "../opinionMapProjector.ts";

const projector = new OpinionMapProjector(
  new OutletInsertMapper(),
  new OpinionMapInsertMapper(),
  new StanceInsertMapper(),
  new OpinionStanceViewMapper(),
  new ContestedPointMapper(),
);

function outlet(id: string): Outlet {
  return new Outlet({
    id,
    slug: new Slug(id),
    name: { en: `Outlet ${id}`, ja: `媒体 ${id}` },
    type: MediaType.Newspaper,
    regionCode: RegionCode.International,
    status: PublishStatus.Published,
  });
}

function stance(id: string, outletId: string, value: number, bucket: StanceBucket): Stance {
  return new Stance({
    id,
    outletId,
    articleId: null,
    positionValue: new PositionValue(value),
    bucket,
    oneLine: { en: id, ja: id },
    sourceUrl: `https://example.com/${id}`,
  });
}

function opinionMap(): OpinionMap {
  return new OpinionMap({
    id: "om1",
    eventId: "t1",
    axis: new OpinionAxis({
      leftPole: { en: "Fix", ja: "是正" },
      rightPole: { en: "Accept", ja: "容認" },
    }),
    stances: [
      stance("s1", "o1", -0.6, StanceBucket.Left),
      stance("s2", "o2", 0.7, StanceBucket.Right),
    ],
    status: PublishStatus.Published,
  });
}

const outlets = new Map([
  ["o1", outlet("o1")],
  ["o2", outlet("o2")],
]);

const ISSUE_TITLE = { en: "The weak yen", ja: "円安" };

describe("OpinionMapProjector", () => {
  it("正常系: 削除→媒体→意見マップ→立場→ビュー→割れている issue の SQL 列を作る", () => {
    const statements = projector.publishStatements(opinionMap(), outlets, ISSUE_TITLE);
    // 3 削除 + 2 媒体 + 1 意見マップ + 2 立場 + 2 立場ビュー + 1 割れている論点
    expect(statements).toHaveLength(11);
    const sql = statements.map((s) => s.sql).join("\n");
    expect(sql).toContain("p_media_outlet");
    expect(sql).toContain("p_opinion_map");
    expect(sql).toContain("v_opinion_stance");
    expect(sql).toContain("v_contested_point");
  });

  it("異常系: 立場が参照する媒体が無ければ落とす（閉包違反）", () => {
    expect(() =>
      projector.publishStatements(opinionMap(), new Map([["o1", outlet("o1")]]), ISSUE_TITLE),
    ).toThrow(/outlet not found: o2/);
  });

  it("正常系: unpublish は意見マップ・立場・派生ビューを消す SQL を作る", () => {
    const sql = projector
      .unpublishStatements("om1")
      .map((s) => s.sql)
      .join("\n");
    expect(sql).toContain("v_opinion_stance");
    expect(sql).toContain("v_contested_point");
    expect(sql).toContain("p_stance");
    expect(sql).toContain("p_opinion_map");
  });
});
