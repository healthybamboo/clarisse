import { EpistemicLabel } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { AiIssueDraftPayload } from "../../issueDraft.schema.ts";
import { GeneratedIssueDraftMapper } from "../generatedIssueDraft.mapper.ts";

function node(overrides: Partial<AiIssueDraftPayload["causes"][number]> = {}) {
  return {
    titleEn: "A wide rate gap",
    titleJa: "日米の大きな金利差",
    descriptionEn: "US rates high, Japan's low.",
    descriptionJa: "米国が高金利・日本が低金利。",
    confidence: 78,
    label: EpistemicLabel.Fact,
    weight: 0.9,
    sources: [],
    children: [],
    ...overrides,
  };
}

function payload(overrides: Partial<AiIssueDraftPayload> = {}): AiIssueDraftPayload {
  return {
    slug: "yen-breaks-160",
    titleEn: "Yen breaks 160",
    titleJa: "円、1ドル160円突破",
    leadEn: "Lead in English.",
    leadJa: "日本語のリード。",
    focalDescriptionEn: "The yen crossed 160.",
    focalDescriptionJa: "円が160円を超えた。",
    focalConfidence: 95,
    focalLabel: EpistemicLabel.Fact,
    focalSources: [],
    causes: [node()],
    futures: [node({ label: EpistemicLabel.Prediction, weight: 0.5 })],
    ...overrides,
  };
}

describe("GeneratedIssueDraftMapper", () => {
  const mapper = new GeneratedIssueDraftMapper();

  it("正常系: 平坦な i18n フィールドを I18nText へ畳む", () => {
    const draft = mapper.map(payload());
    expect(draft.title).toEqual({ en: "Yen breaks 160", ja: "円、1ドル160円突破" });
    expect(draft.lead).toEqual({ en: "Lead in English.", ja: "日本語のリード。" });
    expect(draft.focal.description).toEqual({
      en: "The yen crossed 160.",
      ja: "円が160円を超えた。",
    });
    expect(draft.causes[0].title).toEqual({
      en: "A wide rate gap",
      ja: "日米の大きな金利差",
    });
  });

  it("正常系: 位置づけ・ラベル・slug をそのまま引き継ぐ", () => {
    const draft = mapper.map(payload());
    expect(draft.slug).toBe("yen-breaks-160");
    expect(draft.focal.label).toBe(EpistemicLabel.Fact);
    expect(draft.futures[0].label).toBe(EpistemicLabel.Prediction);
    expect(draft.causes).toHaveLength(1);
    expect(draft.futures).toHaveLength(1);
  });

  it("正常系: 1 段の子ノードを写し、その子は空にする", () => {
    const draft = mapper.map(
      payload({ causes: [node({ children: [node({ titleJa: "米国の高金利" })] })] }),
    );
    expect(draft.causes[0].children).toHaveLength(1);
    expect(draft.causes[0].children[0].title.ja).toBe("米国の高金利");
    expect(draft.causes[0].children[0].children).toEqual([]);
  });

  it("異常系: 範囲外の確からしさを 0–100 の整数へ丸める", () => {
    const draft = mapper.map(
      payload({
        focalConfidence: 140,
        causes: [node({ confidence: -20 }), node({ confidence: 61.7 })],
      }),
    );
    expect(draft.focal.confidence).toBe(100);
    expect(draft.causes[0].confidence).toBe(0);
    expect(draft.causes[1].confidence).toBe(62);
  });

  it("正常系: 出典の平坦フィールドを I18nText 付きの Source へ畳む", () => {
    const draft = mapper.map(
      payload({
        focalSources: [
          {
            outlet: "Reuters",
            title: "Yen 160",
            url: "https://reuters.com/a",
            noteEn: "It crossed 160.",
            noteJa: "160円を超えた。",
          },
        ],
        causes: [
          node({
            sources: [
              {
                outlet: "Nikkei",
                title: "Rate gap",
                url: "https://nikkei.com/b",
                noteEn: "Rates diverge.",
                noteJa: "金利が開く。",
              },
            ],
          }),
        ],
      }),
    );
    expect(draft.focal.sources).toEqual([
      {
        outlet: "Reuters",
        title: "Yen 160",
        url: "https://reuters.com/a",
        note: { en: "It crossed 160.", ja: "160円を超えた。" },
      },
    ]);
    expect(draft.causes[0].sources[0].note).toEqual({ en: "Rates diverge.", ja: "金利が開く。" });
  });

  it("正常系: 出典が無いノードは空配列になる", () => {
    const draft = mapper.map(payload());
    expect(draft.focal.sources).toEqual([]);
    expect(draft.causes[0].sources).toEqual([]);
  });

  it("異常系: 範囲外の重みを 0.0–1.0 へ丸める", () => {
    const draft = mapper.map(
      payload({ causes: [node({ weight: 3 }), node({ weight: -1 }), node({ weight: 0.126 })] }),
    );
    expect(draft.causes[0].weight).toBe(1);
    expect(draft.causes[1].weight).toBe(0);
    expect(draft.causes[2].weight).toBe(0.13);
  });
});
