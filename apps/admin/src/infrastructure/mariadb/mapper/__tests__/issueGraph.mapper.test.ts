import {
  CausalEdge,
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  EventGraph,
  NodePosition,
  PublishStatus,
  Slug,
  Source,
  Weight,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { IssueGraphMapper } from "../issueGraph.mapper.ts";

const mapper = new IssueGraphMapper();

function node(
  id: string,
  position: NodePosition,
  parentId: string | null,
  order: number,
  confidence = 70,
): CausalNode {
  return new CausalNode({
    id,
    position,
    title: { en: id, ja: id },
    description: { en: "", ja: "" },
    confidence: new Confidence(confidence),
    label: position === NodePosition.Future ? EpistemicLabel.Prediction : EpistemicLabel.Fact,
    parentId,
    order,
  });
}

/** 焦点 f、原因 c1（その原因 c2）、未来 t1 の因果マップ。 */
function sampleMap(): CausalMap {
  return new CausalMap({
    nodes: [
      node("f", NodePosition.Focal, null, 0, 90),
      node("c1", NodePosition.Cause, "f", 0),
      node("c2", NodePosition.Cause, "c1", 0),
      node("t1", NodePosition.Future, "f", 0),
    ],
    edges: [
      new CausalEdge({ id: "e1", fromNodeId: "c1", toNodeId: "f", weight: new Weight(0.8) }),
      new CausalEdge({ id: "e2", fromNodeId: "c2", toNodeId: "c1", weight: new Weight(0.6) }),
      new CausalEdge({ id: "e3", fromNodeId: "f", toNodeId: "t1", weight: new Weight(0.4) }),
    ],
  });
}

describe("IssueGraphMapper.toParts", () => {
  it("正常系: 焦点ノードの ID を焦点事象 ID にする", () => {
    expect(mapper.toParts(sampleMap(), PublishStatus.Draft).focalEventId).toBe("f");
  });

  it("正常系: 各ノードを事象に、公開状態を継承させる", () => {
    const parts = mapper.toParts(sampleMap(), PublishStatus.Published);
    expect(parts.events.map((e) => e.id).sort()).toEqual(["c1", "c2", "f", "t1"]);
    expect(parts.events.every((e) => e.status === PublishStatus.Published)).toBe(true);
  });

  it("正常系: 原因は子→親、未来は親→子の向きでリンクにする", () => {
    const links = mapper.toParts(sampleMap(), PublishStatus.Draft).links;
    const byChild = new Map(links.map((l) => [l.id, l]));
    // c1（原因）: c1 → f
    expect(byChild.get("ln-c1")).toMatchObject({ fromEventId: "c1", toEventId: "f" });
    // c2（原因）: c2 → c1
    expect(byChild.get("ln-c2")).toMatchObject({ fromEventId: "c2", toEventId: "c1" });
    // t1（未来）: f → t1
    expect(byChild.get("ln-t1")).toMatchObject({ fromEventId: "f", toEventId: "t1" });
  });

  it("正常系: リンクの重みはエッジから引く（どちら向きでも）", () => {
    const links = mapper.toParts(sampleMap(), PublishStatus.Draft).links;
    expect(links.find((l) => l.id === "ln-c1")?.weight.value).toBe(0.8);
    expect(links.find((l) => l.id === "ln-t1")?.weight.value).toBe(0.4);
  });

  it("正常系: 出典を事象へ引き継ぐ", () => {
    const source = new Source({
      outlet: "Reuters",
      title: "Yen slides",
      url: "https://www.reuters.com/markets/yen",
      note: { en: "n", ja: "メモ" },
    });
    const map = new CausalMap({
      nodes: [
        node("f", NodePosition.Focal, null, 0),
        new CausalNode({ ...node("c1", NodePosition.Cause, "f", 0), sources: [source] }),
      ],
      edges: [],
    });
    const parts = mapper.toParts(map, PublishStatus.Draft);
    expect(parts.events.find((e) => e.id === "c1")?.sources).toHaveLength(1);
  });

  it("異常系: 焦点ノードが無ければ送出する", () => {
    const map = new CausalMap({ nodes: [node("c1", NodePosition.Cause, null, 0)], edges: [] });
    expect(() => mapper.toParts(map, PublishStatus.Draft)).toThrow(/焦点/);
  });

  it("正常系: slug はノード ID から決定的（同じ入力で同じ slug）", () => {
    const a = mapper.toParts(sampleMap(), PublishStatus.Draft).events.find((e) => e.id === "c1");
    const b = mapper.toParts(sampleMap(), PublishStatus.Draft).events.find((e) => e.id === "c1");
    expect(a?.slug.value).toBe(b?.slug.value);
    expect(a?.slug.isValid()).toBe(true);
  });
});

describe("IssueGraphMapper.toCausalMap ↔ toParts（往復）", () => {
  it("正常系: 因果マップ → 部品 → 事象グラフ → 因果マップ で構造が戻る", () => {
    const original = sampleMap();
    const parts = mapper.toParts(original, PublishStatus.Published);
    const graph = new EventGraph({ events: parts.events, links: parts.links });
    const back = mapper.toCausalMap(parts.focalEventId, graph);

    const shape = (map: CausalMap) =>
      [...map.nodes].map((n) => `${n.id}:${n.position}:${n.parentId ?? "-"}`).sort();
    expect(shape(back)).toEqual(shape(original));
    // 焦点の確信度・原因の重みが保たれる。
    expect(back.nodes.find((n) => n.position === NodePosition.Focal)?.confidence.value).toBe(90);
    expect(back.edges.find((e) => e.toNodeId === "f" || e.fromNodeId === "f")).toBeDefined();
    expect(back.isValid()).toBe(true);
  });

  it("正常系: 焦点が無いグラフは空の因果マップになる", () => {
    const empty = mapper.toCausalMap("missing", new EventGraph({ events: [], links: [] }));
    expect(empty.nodes).toEqual([]);
    expect(empty.edges).toEqual([]);
  });
});
