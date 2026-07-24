import { describe, expect, it } from "vitest";
import { Confidence } from "../../../issue/models/confidence";
import { EpistemicLabel } from "../../../issue/models/epistemicLabel";
import { Source } from "../../../issue/models/source";
import { Weight } from "../../../issue/models/weight";
import { PublishStatus, Slug } from "../../../valueObject";
import { CausalLink } from "../causalLink";
import { Event } from "../event";

function build(overrides: Partial<ConstructorParameters<typeof Event>[0]> = {}): Event {
  return new Event({
    id: "e1",
    slug: new Slug("energy-prices-rise"),
    title: { en: "Energy prices rise", ja: "エネルギー価格の上昇" },
    description: { en: "", ja: "" },
    confidence: new Confidence(80),
    label: EpistemicLabel.Fact,
    status: PublishStatus.Published,
    occurredAt: "2026-07-01T00:00:00Z",
    ...overrides,
  });
}

describe("Event", () => {
  it("正常系: slug・確信度・ラベル・見出し(EN) が揃っていれば妥当", () => {
    expect(build().isValid()).toBe(true);
  });

  it("正常系: 未発生（予測）の事象は occurredAt が null でよい", () => {
    expect(build({ occurredAt: null, label: EpistemicLabel.Prediction }).isValid()).toBe(true);
  });

  it("正常系: 出典は省略すると空配列になる", () => {
    expect(build().sources).toEqual([]);
  });

  it("異常系: 見出し(EN) が空なら不正", () => {
    expect(build({ title: { en: "", ja: "エネルギー価格の上昇" } }).isValid()).toBe(false);
  });

  it("異常系: slug が許可形でなければ不正（再帰検証）", () => {
    expect(build({ slug: new Slug("Energy Prices") }).isValid()).toBe(false);
  });

  it("異常系: 出典が不正なら不正（再帰検証）", () => {
    const broken = new Source({
      outlet: "",
      title: "",
      url: "not-a-url",
      note: { en: "", ja: "" },
    });
    expect(build({ sources: [broken] }).isValid()).toBe(false);
  });
});

describe("CausalLink", () => {
  it("正常系: 別々の事象を結ぶリンクは妥当", () => {
    const link = new CausalLink({
      id: "l1",
      fromEventId: "a",
      toEventId: "b",
      weight: new Weight(0.7),
    });
    expect(link.isValid()).toBe(true);
    expect(link.order).toBe(0);
  });

  it("異常系: 自己ループは不正", () => {
    const link = new CausalLink({
      id: "l1",
      fromEventId: "a",
      toEventId: "a",
      weight: new Weight(0.7),
    });
    expect(link.isValid()).toBe(false);
  });

  it("異常系: 重みが範囲外なら不正（再帰検証）", () => {
    const link = new CausalLink({
      id: "l1",
      fromEventId: "a",
      toEventId: "b",
      weight: new Weight(1.4),
    });
    expect(link.isValid()).toBe(false);
  });
});
