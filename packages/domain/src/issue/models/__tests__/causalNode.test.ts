import { describe, expect, it } from "vitest";
import { CausalNode, Confidence, EpistemicLabel, NodePosition, Source } from "../index";

function node(sources: Source[]): CausalNode {
  return new CausalNode({
    id: "n1",
    position: NodePosition.Focal,
    title: { en: "Focal", ja: "焦点" },
    description: { en: "", ja: "" },
    confidence: new Confidence(80),
    label: EpistemicLabel.Fact,
    parentId: null,
    order: 0,
    sources,
  });
}

const source = new Source({
  outlet: "Reuters",
  title: "Yen 160",
  url: "https://reuters.com/a",
  note: { en: "note", ja: "注" },
});

describe("CausalNode の出典", () => {
  it("正常系: sources 未指定なら空配列になる", () => {
    const n = new CausalNode({
      id: "n1",
      position: NodePosition.Focal,
      title: { en: "Focal", ja: "焦点" },
      description: { en: "", ja: "" },
      confidence: new Confidence(80),
      label: EpistemicLabel.Fact,
      parentId: null,
      order: 0,
    });
    expect(n.sources).toEqual([]);
    expect(n.isValid()).toBe(true);
  });

  it("正常系: 妥当な出典を持てば妥当", () => {
    expect(node([source]).isValid()).toBe(true);
  });

  it("異常系: 出典が 1 つでも不正なら isValid は false（再帰検証）", () => {
    const bad = new Source({ ...source, url: "not-a-url" });
    expect(node([source, bad]).isValid()).toBe(false);
  });
});
