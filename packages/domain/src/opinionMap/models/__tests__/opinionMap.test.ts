import { describe, expect, it } from "vitest";
import { PublishStatus } from "../../../valueObject";
import {
  OpinionAxis,
  OpinionMap,
  type OpinionMapViolationCode,
  PositionValue,
  Stance,
  StanceBucket,
} from "../index";

function stance(id: string, outletId: string, value: number, bucket: StanceBucket): Stance {
  return new Stance({
    id,
    outletId,
    articleId: null,
    positionValue: new PositionValue(value),
    bucket,
    oneLine: { en: id, ja: id },
    sourceUrl: "https://example.com",
  });
}

function mapWith(stances: Stance[]): OpinionMap {
  return new OpinionMap({
    id: "om1",
    topicId: "t1",
    regionId: "INTL",
    question: { en: "q", ja: "問" },
    axis: new OpinionAxis({
      leftPole: { en: "Fix", ja: "是正" },
      rightPole: { en: "Accept", ja: "容認" },
    }),
    stances,
    status: PublishStatus.Draft,
  });
}

function codes(map: OpinionMap): OpinionMapViolationCode[] {
  return map.validate().map((v) => v.code);
}

describe("OpinionMap", () => {
  it("正常系: bucket が導出と整合し Outlet が一意なら isValid は true / validate は空", () => {
    const map = mapWith([
      stance("s1", "o1", -0.6, StanceBucket.Left),
      stance("s2", "o2", 0.0, StanceBucket.Neutral),
      stance("s3", "o3", 0.7, StanceBucket.Right),
    ]);
    expect(map.isValid()).toBe(true);
    expect(map.validate()).toEqual([]);
  });

  it("異常系: bucket が positionValue の導出と食い違うと invalid-stance（Stance.isValid 経由）", () => {
    const map = mapWith([stance("s1", "o1", 0.6, StanceBucket.Left)]);
    expect(codes(map)).toContain("invalid-stance");
    expect(map.isValid()).toBe(false);
  });

  it("異常系: 同一 Outlet が重複すると duplicate-outlet", () => {
    const map = mapWith([
      stance("s1", "o1", -0.6, StanceBucket.Left),
      stance("s2", "o1", 0.6, StanceBucket.Right),
    ]);
    expect(codes(map)).toContain("duplicate-outlet");
  });
});
