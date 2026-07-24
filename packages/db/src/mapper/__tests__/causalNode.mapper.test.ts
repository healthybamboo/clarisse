import { CausalNode, Confidence, EpistemicLabel, NodePosition, Source } from "@clarisse/domain";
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
  sources: null,
};

const sourceJson =
  '[{"outlet":"Reuters","title":"Yen 160","url":"https://reuters.com/a","note":{"en":"note","ja":"注"}}]';

function sampleParams(parentId: string | null = null) {
  return {
    id: "n1",
    position: NodePosition.Cause,
    title: { en: "Rate gap", ja: "金利差" },
    description: { en: "d", ja: "説明" },
    confidence: new Confidence(78),
    label: EpistemicLabel.Fact,
    parentId,
    order: 2,
  };
}

function sample(parentId: string | null = null): CausalNode {
  return new CausalNode(sampleParams(parentId));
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

  it("正常系: sources が NULL なら空配列にする", () => {
    expect(causalNodeMapper.map(row).sources).toEqual([]);
  });

  it("正常系: sources JSON を Source 配列へ展開する", () => {
    const sources = causalNodeMapper.map({ ...row, sources: sourceJson }).sources;
    expect(sources).toHaveLength(1);
    expect(sources[0]).toBeInstanceOf(Source);
    expect(sources[0].outlet).toBe("Reuters");
    expect(sources[0].note.ja).toBe("注");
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

  it("正常系: 出典なしのノードは sources 列を NULL にする", () => {
    expect(causalNodeInsertMapper.map(sample(), "m1").sources).toBeNull();
  });

  it("正常系: 出典を JSON へ畳んで sources 列に入れる", () => {
    const node = new CausalNode({
      ...sampleParams(),
      sources: [
        new Source({
          outlet: "Reuters",
          title: "Yen 160",
          url: "https://reuters.com/a",
          note: { en: "note", ja: "注" },
        }),
      ],
    });
    expect(causalNodeInsertMapper.map(node, "m1").sources).toBe(sourceJson);
  });
});

describe("CausalNode 往復", () => {
  it("正常系: 行 → ドメイン → 挿入行 で行に戻る（parentId=null / 非null 両方）", () => {
    expect(causalNodeInsertMapper.map(causalNodeMapper.map(row), "m1")).toEqual(row);
    const withParent = { ...row, parentId: "root" };
    expect(causalNodeInsertMapper.map(causalNodeMapper.map(withParent), "m1")).toEqual(withParent);
  });

  it("正常系: 出典つきの行も往復で保たれる", () => {
    const withSources = { ...row, sources: sourceJson };
    expect(causalNodeInsertMapper.map(causalNodeMapper.map(withSources), "m1")).toEqual(
      withSources,
    );
  });
});
