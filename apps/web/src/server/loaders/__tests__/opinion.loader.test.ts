import { describe, expect, it } from "vitest";
import type { OpinionRows } from "../../gateways/opinion.gateway";
import { buildOpinionViews } from "../opinion.loader";

function stanceRow(
  id: string,
  positionValue: number,
  bucket: string,
  outletName = '{"en":"Wire","ja":"通信"}',
  outletRegionCode = "INTL",
) {
  return {
    id,
    opinionMapId: "om1",
    mediaOutletId: `o-${id}`,
    outletName,
    outletType: "NEWSPAPER",
    outletRegionCode,
    positionValue,
    bucket,
    oneLine: `{"en":"line ${id}","ja":"一言 ${id}"}`,
    sourceUrl: `https://example.com/${id}`,
    articleId: null,
    imageUrl: null,
  };
}

const rows: OpinionRows = {
  maps: [
    {
      map: {
        id: "om1",
        eventId: "t1",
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

    expect(view.leftPole).toBe("Fix");
    expect(view.rightPole).toBe("Accept");
    expect(view.analyzedCount).toBe(3);
    expect(view.leftCount).toBe(1);
    expect(view.neutralCount).toBe(1);
    expect(view.rightCount).toBe(1);
    expect(view.stances.map((s) => s.positionPct)).toEqual([20, 50, 85]);
  });

  it("正常系: ja ロケールで pole / 媒体名 / 一言を解決する", () => {
    const [view] = buildOpinionViews(rows, "ja");

    expect(view.leftPole).toBe("是正");
    expect(view.stances[0].outletName).toBe("通信");
    expect(view.stances[0].oneLine).toBe("一言 s1");
  });

  it("正常系: 意見マップが無ければ空配列", () => {
    expect(buildOpinionViews({ maps: [] }, "en")).toEqual([]);
  });
});

describe("buildOpinionViews（リージョン出し分け）", () => {
  /** 国際媒体 2 件 ＋ 日系ドメスティック媒体 1 件を持つ意見マップ。 */
  const mixed: OpinionRows = {
    maps: [
      {
        map: {
          id: "om1",
          eventId: "t1",
          leftPole: '{"en":"Fix","ja":"是正"}',
          rightPole: '{"en":"Accept","ja":"容認"}',
        },
        stances: [
          stanceRow("intl1", -0.6, "LEFT", '{"en":"Reuters","ja":"ロイター"}', "INTL"),
          stanceRow("intl2", 0.7, "RIGHT", '{"en":"CNN","ja":"CNN"}', "INTL"),
          stanceRow("jp1", 0.0, "NEUTRAL", '{"en":"Life Post","ja":"くらし新報"}', "JP"),
        ],
      },
    ],
  };

  it("正常系: 日本(ja)の読者には国際媒体も日系媒体も見せる", () => {
    const [view] = buildOpinionViews(mixed, "ja");
    expect(view.stances.map((s) => s.outletName)).toEqual(["ロイター", "CNN", "くらし新報"]);
    expect(view.analyzedCount).toBe(3);
  });

  it("正常系: 国際(en)の読者には日系ドメスティック媒体を出さない", () => {
    const [view] = buildOpinionViews(mixed, "en");
    expect(view.stances.map((s) => s.outletName)).toEqual(["Reuters", "CNN"]);
    expect(view.analyzedCount).toBe(2);
  });

  it("正常系: 件数は絞った後の立場から数える（表示と数字が食い違わない）", () => {
    const [view] = buildOpinionViews(mixed, "en");
    // 日系(JP)の中立 1 件が除かれるので neutralCount は 0 になる。
    expect(view.leftCount).toBe(1);
    expect(view.neutralCount).toBe(0);
    expect(view.rightCount).toBe(1);
  });

  it("正常系: 米国(US)ローカル媒体は日本の読者にも国際の読者にも出さない", () => {
    const usOnly: OpinionRows = {
      maps: [
        {
          map: { ...mixed.maps[0].map },
          stances: [stanceRow("us1", 0.2, "RIGHT", '{"en":"Local US","ja":"米ローカル"}', "US")],
        },
      ],
    };
    expect(buildOpinionViews(usOnly, "en")).toEqual([]);
    expect(buildOpinionViews(usOnly, "ja")).toEqual([]);
  });

  it("正常系: 表示できる立場が 1 件も無い意見マップは返さない（空パネルを出さない）", () => {
    const jpOnly: OpinionRows = {
      maps: [
        {
          map: { ...mixed.maps[0].map },
          stances: [stanceRow("jp1", 0.0, "NEUTRAL", '{"en":"Life Post","ja":"くらし新報"}', "JP")],
        },
      ],
    };
    expect(buildOpinionViews(jpOnly, "en")).toEqual([]);
    expect(buildOpinionViews(jpOnly, "ja")).toHaveLength(1);
  });
});
