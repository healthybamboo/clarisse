import { describe, expect, it } from "vitest";
import {
  CausalEdge,
  CausalMap,
  type CausalMapViolationCode,
  CausalNode,
  Confidence,
  EpistemicLabel,
  NodePosition,
  Weight,
} from "../index";

function node(id: string, position: NodePosition, parentId: string | null = null): CausalNode {
  return new CausalNode({
    id,
    position,
    title: { en: id, ja: id },
    description: { en: "", ja: "" },
    confidence: new Confidence(80),
    label: EpistemicLabel.Fact,
    parentId,
    order: 0,
  });
}

function edge(id: string, fromNodeId: string, toNodeId: string, w = 0.5): CausalEdge {
  return new CausalEdge({ id, fromNodeId, toNodeId, weight: new Weight(w) });
}

/** 原因 → 焦点 → 未来 の妥当な最小マップ。 */
function validMap(): CausalMap {
  return new CausalMap({
    nodes: [
      node("cause", NodePosition.Cause),
      node("focal", NodePosition.Focal),
      node("future", NodePosition.Future),
    ],
    edges: [edge("e1", "cause", "focal"), edge("e2", "focal", "future")],
  });
}

function codes(map: CausalMap): CausalMapViolationCode[] {
  return map.validate().map((v) => v.code);
}

describe("CausalMap", () => {
  it("正常系: 焦点1つ・向き正順・非循環なら isValid は true / validate は空", () => {
    const map = validMap();
    expect(map.isValid()).toBe(true);
    expect(map.validate()).toEqual([]);
  });

  it("異常系: 焦点ノードが 0/2 個だと focal-count", () => {
    const zero = new CausalMap({ nodes: [node("cause", NodePosition.Cause)], edges: [] });
    expect(codes(zero)).toContain("focal-count");
    const two = new CausalMap({
      nodes: [node("f1", NodePosition.Focal), node("f2", NodePosition.Focal)],
      edges: [],
    });
    expect(codes(two)).toContain("focal-count");
  });

  it("異常系: 存在しないノードを指すエッジは dangling-edge", () => {
    const map = new CausalMap({
      nodes: validMap().nodes,
      edges: [edge("bad", "focal", "ghost")],
    });
    expect(codes(map)).toContain("dangling-edge");
    expect(map.isValid()).toBe(false);
  });

  it("異常系: 未来 → 原因 の逆流エッジは backward-flow", () => {
    const map = new CausalMap({
      nodes: validMap().nodes,
      edges: [edge("back", "future", "cause")],
    });
    expect(codes(map)).toContain("backward-flow");
  });

  it("異常系: 循環するエッジは cycle", () => {
    const map = new CausalMap({
      nodes: [
        node("a", NodePosition.Cause),
        node("b", NodePosition.Cause),
        node("focal", NodePosition.Focal),
      ],
      edges: [edge("e1", "a", "b"), edge("e2", "b", "a")],
    });
    expect(codes(map)).toContain("cycle");
  });

  it("異常系: 存在しない親/自己親は dangling-parent / self-parent", () => {
    const dangling = new CausalMap({
      nodes: [...validMap().nodes, node("child", NodePosition.Cause, "ghost")],
      edges: [],
    });
    expect(codes(dangling)).toContain("dangling-parent");
    const selfie = new CausalMap({
      nodes: [...validMap().nodes, node("selfie", NodePosition.Cause, "selfie")],
      edges: [],
    });
    expect(codes(selfie)).toContain("self-parent");
  });

  it("異常系: 子ノードの不変条件違反（不正 confidence）は invalid-node（再帰的検証）", () => {
    const bad = new CausalNode({
      id: "bad",
      position: NodePosition.Cause,
      title: { en: "bad", ja: "bad" },
      description: { en: "", ja: "" },
      confidence: new Confidence(999),
      label: EpistemicLabel.Fact,
      parentId: null,
      order: 0,
    });
    const map = new CausalMap({ nodes: [...validMap().nodes, bad], edges: [] });
    expect(codes(map)).toContain("invalid-node");
    expect(map.isValid()).toBe(false);
  });
});
