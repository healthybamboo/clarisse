import {
  type CausalLink,
  Confidence,
  EpistemicLabel,
  Event,
  EventGraph,
  PublishStatus,
  Slug,
} from "@clarisse/domain";
import type { EventGraphRepository } from "../../../ports/eventGraphRepository.ts";

/**
 * ユースケーステスト用の in-memory {@link EventGraphRepository} fake。
 *
 * events / links を Map で保持し、`findGraphAround` は本物（MariaDbEventGraphRepository）と同じく
 * 焦点から幅優先で近傍を切り出し、端で切れたリンクは落とす。
 */
export class InMemoryEventGraphRepository implements EventGraphRepository {
  readonly events = new Map<string, Event>();
  readonly links = new Map<string, CausalLink>();

  async findEvent(id: string): Promise<Event | null> {
    return this.events.get(id) ?? null;
  }

  async findEventBySlug(slug: string): Promise<Event | null> {
    return [...this.events.values()].find((event) => event.slug.value === slug) ?? null;
  }

  async findRecentEvents(limit: number): Promise<Event[]> {
    return [...this.events.values()].slice(0, limit);
  }

  async searchEvents(query: string, limit: number): Promise<Event[]> {
    const needle = query.trim().toLowerCase();
    return [...this.events.values()]
      .filter(
        (event) =>
          needle === "" ||
          event.title.en.toLowerCase().includes(needle) ||
          event.slug.value.includes(needle),
      )
      .slice(0, limit);
  }

  async findGraphAround(focalEventId: string, depth: number): Promise<EventGraph> {
    const focal = this.events.get(focalEventId);
    if (!focal) return new EventGraph({ events: [], links: [] });
    const collected = new Map<string, Event>([[focalEventId, focal]]);
    const kept = new Map<string, CausalLink>();
    let frontier = [focalEventId];

    for (let step = 0; step < depth && frontier.length > 0; step += 1) {
      const next = new Set<string>();
      for (const link of this.links.values()) {
        if (!frontier.includes(link.fromEventId) && !frontier.includes(link.toEventId)) continue;
        kept.set(link.id, link);
        for (const id of [link.fromEventId, link.toEventId]) {
          const event = this.events.get(id);
          if (event && !collected.has(id)) {
            collected.set(id, event);
            next.add(id);
          }
        }
      }
      frontier = [...next];
    }
    return new EventGraph({
      events: [...collected.values()],
      links: [...kept.values()].filter(
        (link) => collected.has(link.fromEventId) && collected.has(link.toEventId),
      ),
    });
  }

  async saveEvent(event: Event): Promise<void> {
    this.events.set(event.id, event);
  }

  async deleteEvent(id: string): Promise<void> {
    for (const [linkId, link] of this.links) {
      if (link.fromEventId === id || link.toEventId === id) this.links.delete(linkId);
    }
    this.events.delete(id);
  }

  async saveLink(link: CausalLink): Promise<void> {
    this.links.set(link.id, link);
  }

  async deleteLink(id: string): Promise<void> {
    this.links.delete(id);
  }
}

/**
 * テスト用の素朴な {@link Event} を作る。
 * @param id - 事象の ID（slug は `ev-<id>`）。
 * @param titleEn - 英語見出し（省略時は `Event <id>`）。
 * @returns 下書き状態の {@link Event}。
 */
export function sampleEvent(id: string, titleEn = `Event ${id}`): Event {
  return new Event({
    id,
    slug: new Slug(`ev-${id}`),
    title: { en: titleEn, ja: `事象 ${id}` },
    description: { en: "", ja: "" },
    confidence: new Confidence(72),
    label: EpistemicLabel.Fact,
    status: PublishStatus.Draft,
    occurredAt: null,
  });
}
