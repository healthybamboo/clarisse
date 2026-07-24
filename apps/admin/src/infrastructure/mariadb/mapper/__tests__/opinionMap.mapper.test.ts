import {
  OpinionAxis,
  OpinionMap,
  PositionValue,
  PublishStatus,
  Stance,
  StanceBucket,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { OpinionMapMapper } from "../opinionMap.mapper.ts";
import { OpinionMapRowSetMapper } from "../opinionMapRowSet.mapper.ts";
import type { OpinionMapRowSet, StanceRow } from "../opinionMapRowSet.ts";

const toRows = new OpinionMapRowSetMapper();
const toDomain = new OpinionMapMapper();

function sample(): OpinionMap {
  return new OpinionMap({
    id: "om1",
    topicId: "t1",
    regionId: "r-jp",
    question: { en: "How to judge the weak yen?", ja: "円安をどう評価すべきか？" },
    axis: new OpinionAxis({
      leftPole: { en: "Should correct", ja: "是正すべき" },
      rightPole: { en: "Accept it", ja: "容認する" },
    }),
    stances: [
      new Stance({
        id: "s1",
        outletId: "o-kurashi",
        articleId: null,
        positionValue: new PositionValue(-0.8),
        bucket: StanceBucket.Left,
        oneLine: { en: "Households are hurting.", ja: "家計の負担が重い。" },
        sourceUrl: "https://example.com/kurashi",
      }),
      new Stance({
        id: "s2",
        outletId: "o-biz",
        articleId: "a1",
        positionValue: new PositionValue(0.6),
        bucket: StanceBucket.Right,
        oneLine: { en: "A tailwind for exports.", ja: "輸出に追い風。" },
        sourceUrl: "https://example.com/biz",
      }),
    ],
    status: PublishStatus.Draft,
  });
}

describe("OpinionMapRowSetMapper (OpinionMap → 挿入行一式)", () => {
  it("正常系: 軸の両極を opinion_maps 行に平坦化し i18n を JSON に畳む", () => {
    const rows = toRows.map(sample());
    expect(rows.opinionMap).toMatchObject({
      id: "om1",
      topicId: "t1",
      regionId: "r-jp",
      question: '{"en":"How to judge the weak yen?","ja":"円安をどう評価すべきか？"}',
      leftPole: '{"en":"Should correct","ja":"是正すべき"}',
      rightPole: '{"en":"Accept it","ja":"容認する"}',
      publishStatus: PublishStatus.Draft,
    });
  });

  it("正常系: 立場に親マップ ID を埋め、position/bucket/URL/articleId を写す", () => {
    const rows = toRows.map(sample());
    expect(rows.stances).toHaveLength(2);
    expect(rows.stances[0]).toMatchObject({
      id: "s1",
      opinionMapId: "om1",
      mediaOutletId: "o-kurashi",
      positionValue: -0.8,
      bucket: StanceBucket.Left,
      articleId: null,
      sourceUrl: "https://example.com/kurashi",
    });
    expect(rows.stances[1].articleId).toBe("a1");
  });
});

describe("OpinionMap 往復（挿入行 → 読み取り行 → ドメイン）", () => {
  it("正常系: OpinionMap → 行 → OpinionMap で同値に戻る", () => {
    const original = sample();
    const rows = toRows.map(original);
    // 挿入行 → 読み取り行（opinion_maps は内部列を補う。立場は articleId を null 化）
    const readSet: OpinionMapRowSet = {
      opinionMap: {
        ...rows.opinionMap,
        editorNote: null,
        createdAt: "2026-07-24 00:00:00",
        updatedAt: "2026-07-24 00:00:00",
      },
      stances: rows.stances.map((s): StanceRow => ({ ...s, articleId: s.articleId ?? null })),
    };
    const back = toDomain.map(readSet);

    expect(back.equals(original)).toBe(true);
    expect(back.question).toEqual({
      en: "How to judge the weak yen?",
      ja: "円安をどう評価すべきか？",
    });
    expect(back.axis.leftPole.ja).toBe("是正すべき");
    expect(back.stances.map((s) => s.outletId)).toEqual(["o-kurashi", "o-biz"]);
    expect(back.stances[0].positionValue.value).toBe(-0.8);
    expect(back.stances[0].bucket).toBe(StanceBucket.Left);
    expect(back.stances[1].articleId).toBe("a1");
    expect(back.isValid()).toBe(true);
  });
});
