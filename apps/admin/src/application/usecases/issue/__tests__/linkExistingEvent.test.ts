import "reflect-metadata";
import {
  CausalLink,
  Confidence,
  EpistemicLabel,
  Event,
  EventGraph,
  type Issue,
  NodePosition,
  PublishStatus,
  Slug,
  Weight,
} from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { EventGraphRepository } from "../../../ports/eventGraphRepository.ts";
import { LinkEventToFocal } from "../../event/linkEventToFocal.ts";
import { CreateIssueDraft } from "../createIssueDraft.ts";
import type { IssueMetaCommand } from "../issueMetaCommand.ts";
import { LinkExistingEvent } from "../linkExistingEvent.ts";
import { IssueDraftMapper } from "../mapper/issueDraft.mapper.ts";
import { IssueInputMapper } from "../mapper/issueInput.mapper.ts";
import { InMemoryIssueRepository } from "./inMemoryIssueRepository.ts";

function meta(): IssueMetaCommand {
  return {
    id: "i1",
    slug: "yen-160",
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Draft,
    publishedAt: null,
  };
}

function sampleEvent(id: string): Event {
  return new Event({
    id,
    slug: new Slug(`ev-${id}`),
    title: { en: `Event ${id}`, ja: `事象 ${id}` },
    description: { en: "", ja: "" },
    confidence: new Confidence(72),
    label: EpistemicLabel.Fact,
    status: PublishStatus.Draft,
    occurredAt: null,
  });
}

/**
 * ユースケーステスト用の in-memory {@link EventGraphRepository} fake。
 * events / links を保持し、findGraphAround は焦点からの近傍を BFS で切り出す。
 */
class InMemoryGraphRepository implements EventGraphRepository {
  readonly events = new Map<string, Event>();
  readonly links = new Map<string, CausalLink>();

  async findEvent(id: string): Promise<Event | null> {
    return this.events.get(id) ?? null;
  }
  async findEventBySlug(): Promise<Event | null> {
    return null;
  }
  async findRecentEvents(): Promise<Event[]> {
    return [...this.events.values()];
  }
  async searchEvents(): Promise<Event[]> {
    return [...this.events.values()];
  }
  async findGraphAround(focalEventId: string, depth: number): Promise<EventGraph> {
    const focal = this.events.get(focalEventId);
    if (!focal) return new EventGraph({ events: [], links: [] });
    const collected = new Map<string, Event>([[focalEventId, focal]]);
    const kept: CausalLink[] = [];
    let frontier = [focalEventId];
    for (let step = 0; step < depth && frontier.length > 0; step += 1) {
      const next = new Set<string>();
      for (const link of this.links.values()) {
        if (frontier.includes(link.fromEventId) || frontier.includes(link.toEventId)) {
          kept.push(link);
          for (const id of [link.fromEventId, link.toEventId]) {
            const event = this.events.get(id);
            if (event && !collected.has(id)) {
              collected.set(id, event);
              next.add(id);
            }
          }
        }
      }
      frontier = [...next];
    }
    return new EventGraph({
      events: [...collected.values()],
      links: kept.filter((l) => collected.has(l.fromEventId) && collected.has(l.toEventId)),
    });
  }
  async saveEvent(event: Event): Promise<void> {
    this.events.set(event.id, event);
  }
  async deleteEvent(): Promise<void> {}
  async saveLink(link: CausalLink): Promise<void> {
    this.links.set(link.id, link);
  }
  async deleteLink(): Promise<void> {}
}

describe("LinkExistingEvent", () => {
  let repo: InMemoryIssueRepository;
  let graphs: InMemoryGraphRepository;
  let createDraft: CreateIssueDraft;
  let link: LinkExistingEvent;

  // 焦点ノード "focal" の下書き。fake の save が focalEventId="focal" を導く。
  const seed = (): Promise<Issue> => createDraft.execute(meta(), "focal");

  beforeEach(() => {
    repo = new InMemoryIssueRepository();
    graphs = new InMemoryGraphRepository();
    graphs.events.set("focal", sampleEvent("focal"));
    const c = container.createChildContainer();
    c.register(TOKENS.ISSUE_REPOSITORY, { useValue: repo });
    c.register(TOKENS.EVENT_GRAPH_REPOSITORY, { useValue: graphs });
    c.register(TOKENS.LINK_EVENT_TO_FOCAL, { useClass: LinkEventToFocal });
    c.register(TOKENS.ISSUE_INPUT_MAPPER, { useClass: IssueInputMapper });
    c.register(TOKENS.ISSUE_DRAFT_MAPPER, { useClass: IssueDraftMapper });
    createDraft = c.resolve(CreateIssueDraft);
    link = c.resolve(LinkExistingEvent);
  });

  it("正常系: 既存事象を原因として 事象→焦点 のリンクで足す", async () => {
    await seed();
    graphs.events.set("e-cause", sampleEvent("e-cause"));

    await link.execute("i1", "e-cause", NodePosition.Cause);

    const saved = graphs.links.get("ln-e-cause");
    expect(saved?.fromEventId).toBe("e-cause");
    expect(saved?.toEventId).toBe("focal");
  });

  it("正常系: 既存事象を未来として 焦点→事象 のリンクで足す", async () => {
    await seed();
    graphs.events.set("e-future", sampleEvent("e-future"));

    await link.execute("i1", "e-future", NodePosition.Future);

    const saved = graphs.links.get("ln-e-future");
    expect(saved?.fromEventId).toBe("focal");
    expect(saved?.toEventId).toBe("e-future");
  });

  it("異常系: 既にこの地図にある事象は拒否する（二重リンクしない）", async () => {
    await seed();
    graphs.events.set("e-cause", sampleEvent("e-cause"));
    // 既に 焦点近傍に居る状態を作る（e-cause → focal のリンクを張っておく）。
    graphs.links.set(
      "ln-e-cause",
      new CausalLink({
        id: "ln-e-cause",
        fromEventId: "e-cause",
        toEventId: "focal",
        weight: new Weight(0.5),
        order: 0,
      }),
    );
    await expect(link.execute("i1", "e-cause", NodePosition.Future)).rejects.toThrow(
      /既にこの地図/,
    );
  });

  it("異常系: 存在しない事象は拒否する", async () => {
    await seed();
    await expect(link.execute("i1", "missing", NodePosition.Cause)).rejects.toThrow(
      /事象が見つかりません/,
    );
  });

  it("異常系: 存在しないイシューは拒否する", async () => {
    graphs.events.set("e-cause", sampleEvent("e-cause"));
    await expect(link.execute("missing", "e-cause", NodePosition.Cause)).rejects.toThrow(
      /イシューが見つかりません/,
    );
  });
});
