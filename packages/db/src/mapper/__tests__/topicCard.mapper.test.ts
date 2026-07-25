import {
  Category,
  CausalLink,
  CausalMap,
  Confidence,
  EpistemicLabel,
  Event,
  EventGraph,
  Issue,
  PublishStatus,
  Slug,
  Weight,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { TopicCardMapper } from "../topicCard.mapper";
import type { TopicCardSource } from "../topicCard.source";

const mapper = new TopicCardMapper();

function event(id: string, confidence: number): Event {
  return new Event({
    id,
    slug: new Slug(id),
    title: { en: id, ja: id },
    description: { en: "", ja: "" },
    confidence: new Confidence(confidence),
    label: EpistemicLabel.Fact,
    status: PublishStatus.Published,
    occurredAt: null,
  });
}

function link(id: string, from: string, to: string): CausalLink {
  return new CausalLink({
    id,
    fromEventId: from,
    toEventId: to,
    weight: new Weight(0.7),
    order: 0,
  });
}

function issue(focalEventId: string | null): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    focalEventId,
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "", ja: "" },
    status: PublishStatus.Published,
    publishedAt: "2026-07-15T00:00:00Z",
    heroImageUrl: null,
    causalMap: new CausalMap({ nodes: [], edges: [] }),
  });
}

const category = new Category({
  id: "c1",
  slug: new Slug("economy"),
  name: { en: "Economy", ja: "経済" },
  colorToken: "cat-economy",
  status: PublishStatus.Published,
});

function source(focalEventId: string | null, graph: EventGraph): TopicCardSource {
  return { issue: issue(focalEventId), category, graph };
}

describe("TopicCardMapper (Issue + Category + EventGraph → v_topic_card)", () => {
  it("正常系: カテゴリ名/配色を焼き込み、代表確率を原因側/未来側の最大で出す", () => {
    // cause-a(70) → focal ← cause-b(85)、focal → future(60)。原因側 max=85・未来側 max=60。
    const graph = new EventGraph({
      events: [event("focal", 99), event("cause-a", 70), event("cause-b", 85), event("future", 60)],
      links: [
        link("l1", "cause-a", "focal"),
        link("l2", "cause-b", "focal"),
        link("l3", "focal", "future"),
      ],
    });
    const row = mapper.map(source("focal", graph));
    expect(row.categoryName).toBe('{"en":"Economy","ja":"経済"}');
    expect(row.categoryColorToken).toBe("cat-economy");
    expect(row.leadCauseConfidence).toBe(85);
    expect(row.leadFutureConfidence).toBe(60);
    expect(row.isBreaking).toBe(0);
    expect(row.title).toBe('{"en":"Yen 160","ja":"円160円"}');
  });

  it("正常系: その向きに事象が無ければ代表確率は null", () => {
    const graph = new EventGraph({
      events: [event("focal", 99), event("cause-a", 70)],
      links: [link("l1", "cause-a", "focal")],
    });
    const row = mapper.map(source("focal", graph));
    expect(row.leadCauseConfidence).toBe(70);
    expect(row.leadFutureConfidence).toBeNull();
  });

  it("正常系: 焦点が未設定なら代表確率は両方 null", () => {
    const row = mapper.map(source(null, new EventGraph({ events: [], links: [] })));
    expect(row.leadCauseConfidence).toBeNull();
    expect(row.leadFutureConfidence).toBeNull();
  });
});
