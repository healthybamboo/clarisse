import type { schema } from "@clarisse/db";
import { EpistemicLabel } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { EventMapRows } from "../../gateways/eventMap.gateway";
import { buildEventMapView } from "../eventMap.loader";

function event(
  id: string,
  ja: string,
  label = EpistemicLabel.Fact,
  sources: string | null = null,
): schema.PEventRow {
  return {
    id,
    slug: id,
    title: `{"en":"${id}","ja":"${ja}"}`,
    description: '{"en":"","ja":"説明"}',
    confidence: 70,
    epistemicLabel: label,
    sources,
    occurredAt: null,
  };
}

function link(
  id: string,
  from: string,
  to: string,
  weight = 0.5,
  order = 0,
): schema.PCausalLinkRow {
  return { id, fromEventId: from, toEventId: to, weight, sortOrder: order, sources: null };
}

// deep → cause → focal → future（原因 → 結果の向き）。
function rows(overrides: Partial<EventMapRows> = {}): EventMapRows {
  return {
    focal: event("focal", "中心の事象"),
    topic: {
      id: "t1",
      slug: "yen-160",
      categoryId: "c1",
      title: "{}",
      lead: "{}",
      focalEventId: "focal",
      heroImageUrl: null,
      heroImageCreditOutlet: null,
      heroImageCreditUrl: null,
      heroImageProvenance: null,
      publishedAt: null,
    },
    category: {
      id: "c1",
      slug: "econ",
      name: '{"en":"Economy","ja":"経済"}',
      colorToken: "cat-econ",
    },
    events: [
      event("focal", "中心の事象"),
      event("cause", "原因"),
      event("deep", "深い原因"),
      event("future", "未来", EpistemicLabel.Prediction),
    ],
    links: [
      link("l1", "cause", "focal", 0.8),
      link("l2", "deep", "cause", 0.6),
      link("l3", "focal", "future", 0.4),
    ],
    ...overrides,
  };
}

describe("buildEventMapView", () => {
  it("正常系: 中心の事象を焦点にして原因側・未来側を導出する", () => {
    const view = buildEventMapView(rows(), "ja");
    expect(view.topicTitle).toBe("中心の事象");
    expect(view.causeRoots.map((n) => n.id)).toEqual(["cause"]);
    expect(view.causeRoots[0].children.map((n) => n.id)).toEqual(["deep"]);
    expect(view.futureRoots.map((n) => n.id)).toEqual(["future"]);
    expect(view.causeCount).toBe(2);
    expect(view.futureCount).toBe(1);
  });

  it("正常系: 中心を別の事象にすると原因と未来が入れ替わる（視点相対）", () => {
    // cause を中心にすると focal は未来側・deep は原因側。
    const view = buildEventMapView(rows({ focal: rows().events[1] }), "ja");
    expect(view.futureRoots.map((n) => n.id)).toEqual(["focal"]);
    expect(view.causeRoots.map((n) => n.id)).toEqual(["deep"]);
  });

  it("正常系: 線の太さは近傍リンクの重みを使う", () => {
    const view = buildEventMapView(rows(), "ja");
    expect(view.causeRoots[0].edgeWeight).toBe(0.8);
    expect(view.causeRoots[0].children[0].edgeWeight).toBe(0.6);
  });

  it("正常系: 諸説ありラベルと i18n をロケール解決する", () => {
    const view = buildEventMapView(
      rows({ focal: event("focal", "中心", EpistemicLabel.Disputed) }),
      "ja",
    );
    expect(view.topicTitle).toBe("中心");
    expect(view.categoryName).toBe("経済");
    const future = buildEventMapView(rows(), "ja").futureRoots[0];
    expect(future.kindLabel).toBe("予測");
  });

  it("正常系: 出典 JSON を解決する", () => {
    const withSource = rows({
      events: [
        event("focal", "中心"),
        event(
          "cause",
          "原因",
          EpistemicLabel.Fact,
          JSON.stringify([
            {
              outlet: "Reuters",
              title: "Yen slides",
              url: "https://www.reuters.com/markets/yen",
              note: { en: "n", ja: "メモ" },
            },
          ]),
        ),
      ],
      links: [link("l1", "cause", "focal", 0.8)],
    });
    const view = buildEventMapView(withSource, "ja");
    expect(view.causeRoots[0].sources).toEqual([
      {
        outlet: "Reuters",
        title: "Yen slides",
        url: "https://www.reuters.com/markets/yen",
        note: "メモ",
        // 事象の出典に og:image は持たせていない（記事側だけが持つ）。
        imageUrl: null,
      },
    ]);
  });

  it("正常系: 代表トピックが無ければカテゴリは空欄", () => {
    const view = buildEventMapView(rows({ topic: null, category: null }), "ja");
    expect(view.categoryName).toBe("");
    expect(view.categoryColorToken).toBe("--muted");
    expect(view.heroImageUrl).toBeNull();
  });

  it("正常系: 代表トピックのヒーロー画像 URL をビューへ運ぶ", () => {
    const url = "https://img.example.com/yen-160.webp";
    const base = rows();
    const view = buildEventMapView(
      rows({ topic: base.topic && { ...base.topic, heroImageUrl: url } }),
      "ja",
    );
    expect(view.heroImageUrl).toBe(url);
  });

  it("正常系: 代表トピックの公開日を ISO と読者向け表記でビューへ運ぶ", () => {
    const base = rows();
    const dated = rows({
      topic: base.topic && { ...base.topic, publishedAt: "2026-07-28T09:00:00Z" },
    });
    expect(buildEventMapView(dated, "ja").publishedAt).toBe("2026-07-28T09:00:00Z");
    expect(buildEventMapView(dated, "ja").publishedAtLabel).toBe("2026年7月28日");
    expect(buildEventMapView(dated, "en").publishedAtLabel).toBe("July 28, 2026");
  });

  it("正常系: 代表トピックが無ければ公開日も出さない（null）", () => {
    const view = buildEventMapView(rows({ topic: null, category: null }), "ja");
    expect(view.publishedAt).toBeNull();
    expect(view.publishedAtLabel).toBeNull();
  });

  it("異常系: 出所つき（借り物）のヒーロー画像は載せない（借用をやめる前の旧データ）", () => {
    const base = rows();
    const view = buildEventMapView(
      rows({
        topic: base.topic && {
          ...base.topic,
          heroImageUrl: "https://cdn.example.com/reuters/photo.jpg",
          heroImageCreditOutlet: "Reuters",
          heroImageCreditUrl: "https://www.reuters.com/markets/yen",
        },
      }),
      "ja",
    );
    expect(view.heroImageUrl).toBeNull();
  });

  it("正常系: 孤立した事象（リンク無し）は原因も未来も空", () => {
    const view = buildEventMapView(rows({ events: [event("focal", "孤立")], links: [] }), "ja");
    expect(view.causeRoots).toEqual([]);
    expect(view.futureRoots).toEqual([]);
  });
});
