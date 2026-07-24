import { describe, expect, it } from "vitest";
import type { AiOpinionMapPayload } from "../../opinionMapDraft.schema.ts";
import { GeneratedOpinionMapDraftMapper } from "../generatedOpinionMapDraft.mapper.ts";

function stance(
  overrides: Partial<AiOpinionMapPayload["stances"][number]> = {},
): AiOpinionMapPayload["stances"][number] {
  return {
    outletName: "The Example Times",
    positionValue: -0.6,
    oneLineEn: "Calls for tighter rules.",
    oneLineJa: "より厳しい規制を求めている。",
    sourceUrl: "https://example.com/article",
    ...overrides,
  };
}

function payload(overrides: Partial<AiOpinionMapPayload> = {}): AiOpinionMapPayload {
  return {
    questionEn: "Should the policy be tightened?",
    questionJa: "その政策は強化すべきか？",
    leftPoleEn: "Should correct",
    leftPoleJa: "是正すべき",
    rightPoleEn: "Accept",
    rightPoleJa: "容認",
    stances: [stance()],
    ...overrides,
  };
}

describe("GeneratedOpinionMapDraftMapper", () => {
  const mapper = new GeneratedOpinionMapDraftMapper();

  it("正常系: 平坦な i18n フィールドを I18nText へ畳む", () => {
    const draft = mapper.map(payload());
    expect(draft.question).toEqual({
      en: "Should the policy be tightened?",
      ja: "その政策は強化すべきか？",
    });
    expect(draft.leftPole).toEqual({ en: "Should correct", ja: "是正すべき" });
    expect(draft.rightPole).toEqual({ en: "Accept", ja: "容認" });
    expect(draft.stances[0].oneLine).toEqual({
      en: "Calls for tighter rules.",
      ja: "より厳しい規制を求めている。",
    });
  });

  it("正常系: 媒体名・URL・件数をそのまま引き継ぐ", () => {
    const draft = mapper.map(
      payload({ stances: [stance(), stance({ outletName: "Second Outlet" })] }),
    );
    expect(draft.stances).toHaveLength(2);
    expect(draft.stances[0].outletName).toBe("The Example Times");
    expect(draft.stances[0].sourceUrl).toBe("https://example.com/article");
    expect(draft.stances[1].outletName).toBe("Second Outlet");
  });

  it("正常系: 範囲内の位置づけはそのまま通す", () => {
    const draft = mapper.map(payload({ stances: [stance({ positionValue: 0.3 })] }));
    expect(draft.stances[0].positionValue).toBe(0.3);
  });

  it("異常系: 範囲外の位置づけを [-1, 1] へ丸める", () => {
    const draft = mapper.map(
      payload({
        stances: [
          stance({ positionValue: -3 }),
          stance({ positionValue: 2.5 }),
          stance({ positionValue: -1 }),
          stance({ positionValue: 1 }),
        ],
      }),
    );
    expect(draft.stances[0].positionValue).toBe(-1);
    expect(draft.stances[1].positionValue).toBe(1);
    expect(draft.stances[2].positionValue).toBe(-1);
    expect(draft.stances[3].positionValue).toBe(1);
  });
});
