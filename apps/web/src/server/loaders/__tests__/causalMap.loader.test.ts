import type { schema } from "@clarisse/db";
import { EpistemicLabel, EventDirection } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { CausalMapRows } from "../../gateways/causalMap.gateway";
import { buildCausalGraphView, buildCausalMapView } from "../causalMap.loader";

function node(over: Partial<CausalMapRows["nodes"][number]>): CausalMapRows["nodes"][number] {
  return {
    id: "n",
    causalMapId: "m1",
    position: "CAUSE",
    title: '{"en":"t","ja":"た"}',
    description: '{"en":"d","ja":"で"}',
    confidence: 60,
    epistemicLabel: "FACT",
    parentId: "focal",
    sortOrder: 0,
    sources: null,
    ...over,
  };
}

function rows(over: Partial<CausalMapRows> = {}): CausalMapRows {
  return {
    topic: {
      id: "t1",
      slug: "yen-160",
      categoryId: "c-econ",
      title: '{"en":"Yen breaks 160","ja":"円160円突破"}',
      lead: '{"en":"lead","ja":"リード"}',
      publishedAt: "2026-07-16T00:00:00Z",
    },
    category: {
      id: "c-econ",
      slug: "econ",
      name: '{"en":"Economy","ja":"経済"}',
      colorToken: "--cat-econ",
    },
    map: { id: "m1", topicId: "t1", focalNodeId: "focal" },
    nodes: [
      node({ id: "focal", position: "FOCAL", parentId: null, title: '{"en":"Focal","ja":"焦点"}' }),
      node({ id: "cause1", position: "CAUSE", parentId: "focal", confidence: 78, sortOrder: 0 }),
      node({ id: "cause2", position: "CAUSE", parentId: "cause1", confidence: 66, sortOrder: 1 }),
      node({
        id: "future1",
        position: "FUTURE",
        parentId: "focal",
        confidence: 72,
        epistemicLabel: "PREDICTION",
        sortOrder: 2,
      }),
    ],
    edges: [
      { id: "e1", causalMapId: "m1", fromNodeId: "cause1", toNodeId: "focal", weight: 0.8 },
      { id: "e2", causalMapId: "m1", fromNodeId: "focal", toNodeId: "future1", weight: 0.5 },
    ],
    ...over,
  };
}

describe("buildCausalMapView", () => {
  it("正常系: 焦点直下を原因/未来に振り分け parentId で入れ子にする", () => {
    const view = buildCausalMapView(rows(), "en");

    expect(view.causeRoots.map((n) => n.id)).toEqual(["cause1"]);
    expect(view.causeRoots[0].children.map((n) => n.id)).toEqual(["cause2"]);
    expect(view.futureRoots.map((n) => n.id)).toEqual(["future1"]);
    expect(view.causeCount).toBe(2);
    expect(view.futureCount).toBe(1);
    expect(view.topicTitle).toBe("Yen breaks 160");
  });

  it("正常系: エッジ weight を親子ペアから引く（原因は子→親・未来は親→子）", () => {
    const view = buildCausalMapView(rows(), "en");

    expect(view.causeRoots[0].edgeWeight).toBe(0.8);
    expect(view.futureRoots[0].edgeWeight).toBe(0.5);
    // エッジが無いペアは null
    expect(view.causeRoots[0].children[0].edgeWeight).toBeNull();
  });

  it("正常系: DISPUTED を isContested=true にする", () => {
    const view = buildCausalMapView(
      rows({
        nodes: [
          node({ id: "focal", position: "FOCAL", parentId: null }),
          node({ id: "c", position: "CAUSE", parentId: "focal", epistemicLabel: "DISPUTED" }),
        ],
      }),
      "en",
    );

    expect(view.causeRoots[0].isContested).toBe(true);
  });

  it("正常系: ja で kindLabel と i18n を解決する", () => {
    const view = buildCausalMapView(rows(), "ja");

    expect(view.topicTitle).toBe("円160円突破");
    expect(view.categoryName).toBe("経済");
    expect(view.causeRoots[0].kindLabel).toBe("事実");
    expect(view.futureRoots[0].kindLabel).toBe("予測");
  });

  it("正常系: sources 列を解決し note をロケール解決する（NULL は空配列）", () => {
    const sources =
      '[{"outlet":"Reuters","title":"Yen 160","url":"https://reuters.com/a","note":{"en":"It crossed 160.","ja":"160円を超えた。"}}]';
    const view = buildCausalMapView(
      rows({
        nodes: [
          node({ id: "focal", position: "FOCAL", parentId: null }),
          node({ id: "c", position: "CAUSE", parentId: "focal", sources }),
        ],
      }),
      "ja",
    );
    const cause = view.causeRoots[0];
    expect(cause.sources).toEqual([
      {
        outlet: "Reuters",
        title: "Yen 160",
        url: "https://reuters.com/a",
        note: "160円を超えた。",
      },
    ]);
    // 出典なしの焦点は空配列。
    expect(view.futureRoots).toEqual([]);
  });

  it("異常系: 壊れた sources JSON は空配列にフォールバックする", () => {
    const view = buildCausalMapView(
      rows({
        nodes: [
          node({ id: "focal", position: "FOCAL", parentId: null }),
          node({ id: "c", position: "CAUSE", parentId: "focal", sources: "{not json" }),
        ],
      }),
      "en",
    );
    expect(view.causeRoots[0].sources).toEqual([]);
  });

  it("正常系: カテゴリが無ければ色トークンは --muted", () => {
    const view = buildCausalMapView(rows({ category: null }), "en");

    expect(view.categoryColorToken).toBe("--muted");
    expect(view.categoryName).toBe("");
  });
});

describe("buildCausalGraphView（事象グラフ経由）", () => {
  const topic: schema.PTopicRow = {
    id: "t1",
    slug: "yen-160",
    categoryId: "c1",
    title: '{"en":"Yen 160","ja":"円160円突破"}',
    lead: '{"en":"lead","ja":"リード"}',
    focalEventId: "ev-focal",
    heroImageUrl: null,
    publishedAt: "2026-07-15T00:00:00Z",
  };
  const category: schema.PCategoryRow = {
    id: "c1",
    slug: "economy",
    name: '{"en":"Economy","ja":"経済"}',
    colorToken: "cat-economy",
  };
  const event = (id: string, label = EpistemicLabel.Fact, sources: string | null = null) => ({
    id,
    slug: id,
    title: `{"en":"${id}","ja":"${id}"}`,
    description: '{"en":"","ja":""}',
    confidence: 70,
    epistemicLabel: label,
    sources,
    occurredAt: null,
  });
  const branch = (
    eventId: string,
    direction: EventDirection,
    depth: number,
    parentEventId: string,
    weight = 0.5,
    sortOrder = 0,
  ) => ({ focalEventId: "ev-focal", eventId, direction, depth, parentEventId, weight, sortOrder });

  const rows = {
    topic,
    category,
    focalEventId: "ev-focal",
    branches: [
      branch("ev-cause", EventDirection.Cause, 1, "ev-focal", 0.8),
      branch("ev-future", EventDirection.Future, 1, "ev-focal", 0.4),
      branch("ev-deep", EventDirection.Cause, 2, "ev-cause", 0.6),
    ],
    events: [
      event("ev-focal"),
      event("ev-cause"),
      event("ev-deep"),
      event("ev-future", EpistemicLabel.Disputed),
    ],
  };

  it("正常系: 向きで原因/未来に振り分け、parent_event_id で入れ子にする", () => {
    const view = buildCausalGraphView(rows, "ja");
    expect(view.causeRoots.map((n) => n.id)).toEqual(["ev-cause"]);
    expect(view.causeRoots[0].children.map((n) => n.id)).toEqual(["ev-deep"]);
    expect(view.futureRoots.map((n) => n.id)).toEqual(["ev-future"]);
    expect(view.causeCount).toBe(2);
    expect(view.futureCount).toBe(1);
  });

  it("正常系: 線の太さは枝の重みをそのまま使う", () => {
    const view = buildCausalGraphView(rows, "ja");
    expect(view.causeRoots[0].edgeWeight).toBe(0.8);
    expect(view.causeRoots[0].children[0].edgeWeight).toBe(0.6);
  });

  it("正常系: 諸説ありのラベルを立て、i18n をロケールで解決する", () => {
    const view = buildCausalGraphView(rows, "ja");
    expect(view.futureRoots[0].isContested).toBe(true);
    expect(view.topicTitle).toBe("円160円突破");
    expect(view.categoryName).toBe("経済");
  });

  it("正常系: 出典 JSON を解決する", () => {
    const withSource = {
      ...rows,
      events: [
        event("ev-focal"),
        event(
          "ev-cause",
          EpistemicLabel.Fact,
          JSON.stringify([
            {
              outlet: "Reuters",
              title: "Yen slides",
              url: "https://www.reuters.com/markets/yen",
              note: { en: "note", ja: "メモ" },
            },
          ]),
        ),
        event("ev-deep"),
        event("ev-future"),
      ],
    };
    const view = buildCausalGraphView(withSource, "ja");
    expect(view.causeRoots[0].sources).toEqual([
      {
        outlet: "Reuters",
        title: "Yen slides",
        url: "https://www.reuters.com/markets/yen",
        note: "メモ",
      },
    ]);
  });

  it("異常系: 事象行が欠けている枝は落とす（描画を壊さない）", () => {
    const missing = { ...rows, events: [event("ev-focal"), event("ev-future")] };
    const view = buildCausalGraphView(missing, "ja");
    expect(view.causeRoots).toEqual([]);
    expect(view.futureRoots.map((n) => n.id)).toEqual(["ev-future"]);
  });
});
