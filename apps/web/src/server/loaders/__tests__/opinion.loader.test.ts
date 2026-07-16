import { describe, expect, it } from "vitest";
import type { OpinionRows } from "../../gateways/opinion.gateway";
import { buildOpinionViews } from "../opinion.loader";

function stanceRow(
  id: string,
  positionValue: number,
  bucket: string,
  outletName = '{"en":"Wire","ja":"通信"}',
) {
  return {
    id,
    opinionMapId: "om1",
    mediaOutletId: `o-${id}`,
    outletName,
    outletType: "NEWSPAPER",
    positionValue,
    bucket,
    oneLine: `{"en":"line ${id}","ja":"一言 ${id}"}`,
    sourceUrl: `https://example.com/${id}`,
    articleId: null,
  };
}

const rows: OpinionRows = {
  maps: [
    {
      map: {
        id: "om1",
        topicId: "t1",
        regionId: "r-jp",
        question: '{"en":"How to view it?","ja":"どう見る？"}',
        leftPole: '{"en":"Fix","ja":"是正"}',
        rightPole: '{"en":"Accept","ja":"容認"}',
      },
      stances: [
        stanceRow("s1", -0.6, "LEFT"),
        stanceRow("s2", 0.0, "NEUTRAL"),
        stanceRow("s3", 0.7, "RIGHT"),
      ],
    },
  ],
};

describe("buildOpinionViews", () => {
  it("正常系: 位置を 0–100% へ写しバケット件数を集計する", () => {
    const [view] = buildOpinionViews(rows, "en");

    expect(view.question).toBe("How to view it?");
    expect(view.leftPole).toBe("Fix");
    expect(view.rightPole).toBe("Accept");
    expect(view.analyzedCount).toBe(3);
    expect(view.leftCount).toBe(1);
    expect(view.neutralCount).toBe(1);
    expect(view.rightCount).toBe(1);
    expect(view.stances.map((s) => s.positionPct)).toEqual([20, 50, 85]);
  });

  it("正常系: ja ロケールで question / pole / 媒体名 / 一言を解決する", () => {
    const [view] = buildOpinionViews(rows, "ja");

    expect(view.question).toBe("どう見る？");
    expect(view.leftPole).toBe("是正");
    expect(view.stances[0].outletName).toBe("通信");
    expect(view.stances[0].oneLine).toBe("一言 s1");
  });

  it("正常系: 意見マップが無ければ空配列", () => {
    expect(buildOpinionViews({ maps: [] }, "en")).toEqual([]);
  });
});
