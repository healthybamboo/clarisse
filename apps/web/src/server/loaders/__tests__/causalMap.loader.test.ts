import type { schema } from "@clarisse/db";
import { EpistemicLabel, EventDirection } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { buildCausalGraphView } from "../causalMap.loader";

describe("buildCausalGraphView（事象グラフ経由）", () => {
  const topic: schema.PTopicRow = {
    id: "t1",
    slug: "yen-160",
    categoryId: "c1",
    title: '{"en":"Yen 160","ja":"円160円突破"}',
    lead: '{"en":"lead","ja":"リード"}',
    focalEventId: "ev-focal",
    heroImageUrl: "https://img.example.com/yen-160.webp",
    heroImageCreditOutlet: null,
    heroImageCreditUrl: null,
    heroImageProvenance: null,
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

  it("正常系: 枝が空の焦点だけのトピックでも中心を描く（404 にしない）", () => {
    // 原因/未来がまだ無いトピック（生成直後・因果リンク未 publish 等）。中心＝トピックは中身なので
    // ページは 404 にせず描く（fetchCausalGraphRows も枝 0 で null を返さない）。
    const view = buildCausalGraphView(
      { topic, category, focalEventId: "ev-focal", branches: [], events: [event("ev-focal")] },
      "ja",
    );
    expect(view.topicTitle).toBe("円160円突破");
    expect(view.causeRoots).toEqual([]);
    expect(view.futureRoots).toEqual([]);
    expect(view.causeCount).toBe(0);
    expect(view.futureCount).toBe(0);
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

  it("正常系: トピック行のヒーロー画像 URL をビューへ運ぶ（詳細ページの画像表示）", () => {
    expect(buildCausalGraphView(rows, "ja").heroImageUrl).toBe(
      "https://img.example.com/yen-160.webp",
    );
  });

  it("正常系: ヒーロー画像が無いトピックでは null のまま（画像を出さない）", () => {
    const view = buildCausalGraphView({ ...rows, topic: { ...topic, heroImageUrl: null } }, "ja");
    expect(view.heroImageUrl).toBeNull();
  });

  it("異常系: 出所つき（借り物）のヒーロー画像は載せない（借用をやめる前の旧データ）", () => {
    const view = buildCausalGraphView(
      {
        ...rows,
        topic: {
          ...topic,
          heroImageCreditOutlet: "Reuters",
          heroImageCreditUrl: "https://www.reuters.com/markets/yen",
        },
      },
      "ja",
    );
    expect(view.heroImageUrl).toBeNull();
  });

  it("正常系: 公開日を機械可読な ISO と読者向け表記の両方でビューへ運ぶ", () => {
    expect(buildCausalGraphView(rows, "ja").publishedAt).toBe("2026-07-15T00:00:00Z");
    expect(buildCausalGraphView(rows, "ja").publishedAtLabel).toBe("2026年7月15日");
    expect(buildCausalGraphView(rows, "en").publishedAtLabel).toBe("July 15, 2026");
  });

  it("正常系: 公開日が無いトピックでは日付を出さない（null のまま）", () => {
    const view = buildCausalGraphView({ ...rows, topic: { ...topic, publishedAt: null } }, "ja");
    expect(view.publishedAt).toBeNull();
    expect(view.publishedAtLabel).toBeNull();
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
        imageUrl: null, // 画像を持たない旧データでも壊れない
      },
    ]);
  });

  it("正常系: 出典の代表画像（og:image）を引き継ぐ", () => {
    const withImage = {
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
              imageUrl: "https://cdn.reuters.com/yen.jpg",
            },
          ]),
        ),
        event("ev-deep"),
        event("ev-future"),
      ],
    };
    const view = buildCausalGraphView(withImage, "ja");
    expect(view.causeRoots[0].sources[0].imageUrl).toBe("https://cdn.reuters.com/yen.jpg");
  });

  it("異常系: 事象行が欠けている枝は落とす（描画を壊さない）", () => {
    const missing = { ...rows, events: [event("ev-focal"), event("ev-future")] };
    const view = buildCausalGraphView(missing, "ja");
    expect(view.causeRoots).toEqual([]);
    expect(view.futureRoots.map((n) => n.id)).toEqual(["ev-future"]);
  });
});
