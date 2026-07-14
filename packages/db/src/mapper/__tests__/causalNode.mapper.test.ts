import { CausalNode, Confidence, EpistemicLabel, NodePosition } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { PCausalNodeRow } from "../../schema/d1";
import { CausalNodeMapper } from "../causalNode.mapper";
import { CausalNodeInsertMapper } from "../causalNodeInsert.mapper";

const causalNodeMapper = new CausalNodeMapper();
const causalNodeInsertMapper = new CausalNodeInsertMapper();

const row: PCausalNodeRow = {
  id: "n1",
  causalMapId: "m1",
  position: "CAUSE",
  title: '{"en":"Rate gap","ja":"金利差"}',
  description: '{"en":"d","ja":"説明"}',
  confidence: 78,
  epistemicLabel: "FACT",
  parentId: null,
  sortOrder: 2,
};

function sample(parentId: string | null = null): CausalNode {
  return new CausalNode({
    id: "n1",
    position: NodePosition.Cause,
    title: { en: "Rate gap", ja: "金利差" },
    description: { en: "d", ja: "説明" },
    confidence: new Confidence(78),
    label: EpistemicLabel.Fact,
    parentId,
    order: 2,
  });
}

describe("CausalNodeMapper (行 → ドメイン)", () => {
  it("正常系: position/label を enum に、confidence を VO に復元する", () => {
    const n = causalNodeMapper.map(row);
    expect(n.position).toBe(NodePosition.Cause);
    expect(n.label).toBe(EpistemicLabel.Fact);
    expect(n.confidence).toBeInstanceOf(Confidence);
    expect(n.confidence.value).toBe(78);
    expect(n.order).toBe(2);
    expect(n.parentId).toBeNull();
    expect(n.isValid()).toBe(true);
  });

  it("正常系: parent_id が非 NULL のときそのまま写す", () => {
    expect(causalNodeMapper.map({ ...row, parentId: "root" }).parentId).toBe("root");
  });

  it("正常系: confidence の境界（0・100）を保つ", () => {
    expect(causalNodeMapper.map({ ...row, confidence: 0 }).confidence.value).toBe(0);
    expect(causalNodeMapper.map({ ...row, confidence: 100 }).confidence.value).toBe(100);
  });
});

describe("CausalNodeInsertMapper (ドメイン + 親ID → 挿入行)", () => {
  it("正常系: 第 2 ソースの causalMapId を FK 列に埋め、confidence を数値へ戻す", () => {
    const insert = causalNodeInsertMapper.map(sample(), "m1");
    expect(insert.causalMapId).toBe("m1");
    expect(insert.confidence).toBe(78);
    expect(insert.position).toBe("CAUSE");
    expect(insert.epistemicLabel).toBe("FACT");
    expect(insert.sortOrder).toBe(2);
    expect(insert.title).toBe('{"en":"Rate gap","ja":"金利差"}');
  });
});

describe("CausalNode 往復", () => {
  it("正常系: 行 → ドメイン → 挿入行 で行に戻る（parentId=null / 非null 両方）", () => {
    expect(causalNodeInsertMapper.map(causalNodeMapper.map(row), "m1")).toEqual(row);
    const withParent = { ...row, parentId: "root" };
    expect(causalNodeInsertMapper.map(causalNodeMapper.map(withParent), "m1")).toEqual(withParent);
  });
});
