import {
  CausalLink,
  Confidence,
  EpistemicLabel,
  Event,
  EventGraph,
  NodePosition,
  PublishStatus,
  Slug,
  Source,
  Weight,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { EventMapCommandMapper } from "../mapper/eventMapCommand.mapper.ts";

function event(id: string, sources: Source[] = []): Event {
  return new Event({
    id,
    slug: new Slug(`ev-${id}`),
    title: { en: `Event ${id}`, ja: `事象 ${id}` },
    description: { en: "d", ja: "説明" },
    confidence: new Confidence(60),
    label: EpistemicLabel.Fact,
    status: PublishStatus.Draft,
    occurredAt: null,
    sources,
  });
}

function link(id: string, from: string, to: string, weight = 0.8, order = 0): CausalLink {
  return new CausalLink({
    id,
    fromEventId: from,
    toEventId: to,
    weight: new Weight(weight),
    order,
  });
}

describe("EventMapCommandMapper", () => {
  const mapper = new EventMapCommandMapper();

  it("正常系: 焦点・原因・未来を position と parentId を持つ平坦なノードへ写す", () => {
    const graph = new EventGraph({
      events: [event("focal"), event("cause"), event("future")],
      // 原因は 事象→焦点、未来は 焦点→事象。
      links: [link("ln-cause", "cause", "focal"), link("ln-future", "focal", "future")],
    });

    const map = mapper.map(graph, "focal");

    const focal = map.nodes.find((node) => node.id === "focal");
    const cause = map.nodes.find((node) => node.id === "cause");
    const future = map.nodes.find((node) => node.id === "future");
    expect(focal?.position).toBe(NodePosition.Focal);
    expect(focal?.parentId).toBeNull();
    expect(cause?.position).toBe(NodePosition.Cause);
    expect(cause?.parentId).toBe("focal");
    expect(future?.position).toBe(NodePosition.Future);
    expect(future?.parentId).toBe("focal");
  });

  it("正常系: エッジには実リンクの ID と重みを載せる（画面から外せるように）", () => {
    const graph = new EventGraph({
      events: [event("focal"), event("cause")],
      links: [link("real-link-id", "cause", "focal", 0.35)],
    });

    const map = mapper.map(graph, "focal");

    expect(map.edges).toEqual([
      { id: "real-link-id", fromNodeId: "cause", toNodeId: "focal", weight: 0.35 },
    ]);
  });

  it("正常系: 入れ子（原因の原因）を親子で表す", () => {
    const graph = new EventGraph({
      events: [event("focal"), event("c1"), event("c2")],
      links: [link("ln-c1", "c1", "focal"), link("ln-c2", "c2", "c1")],
    });

    const map = mapper.map(graph, "focal");

    expect(map.nodes.find((node) => node.id === "c2")?.parentId).toBe("c1");
    expect(map.nodes.find((node) => node.id === "c2")?.position).toBe(NodePosition.Cause);
  });

  it("正常系: VO を素の値へ戻し、出典も写す", () => {
    const source = new Source({
      outlet: "Reuters",
      title: "Headline",
      url: "https://example.com/a",
      note: { en: "why", ja: "理由" },
    });
    const graph = new EventGraph({ events: [event("focal", [source])], links: [] });

    const map = mapper.map(graph, "focal");

    expect(map.nodes[0].confidence).toBe(60);
    expect(map.nodes[0].sources).toEqual([
      {
        outlet: "Reuters",
        title: "Headline",
        url: "https://example.com/a",
        note: { en: "why", ja: "理由" },
      },
    ]);
  });

  it("異常系: 焦点が近傍に無ければ空の地図を返す", () => {
    const graph = new EventGraph({ events: [event("other")], links: [] });

    expect(mapper.map(graph, "missing")).toEqual({ nodes: [], edges: [] });
  });
});
