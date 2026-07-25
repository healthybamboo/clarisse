import "reflect-metadata";
import {
  Confidence,
  EpistemicLabel,
  Event,
  type EventGraph,
  type Issue,
  NodePosition,
  PublishStatus,
  Slug,
} from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { EventGraphRepository } from "../../../ports/eventGraphRepository.ts";
import { CreateIssueDraft } from "../createIssueDraft.ts";
import type { IssueMetaCommand } from "../issueMetaCommand.ts";
import { LinkExistingEvent } from "../linkExistingEvent.ts";
import { IssueCommandMapper } from "../mapper/issueCommand.mapper.ts";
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
 * ユースケーステスト用の in-memory {@link EventGraphRepository} fake。検索とリンク以外は使わない。
 */
class InMemoryGraphRepository implements EventGraphRepository {
  readonly events = new Map<string, Event>();

  async findEvent(id: string): Promise<Event | null> {
    return this.events.get(id) ?? null;
  }
  async findEventBySlug(): Promise<Event | null> {
    return null;
  }
  async findRecentEvents(): Promise<Event[]> {
    return [...this.events.values()];
  }
  async searchEvents(query: string): Promise<Event[]> {
    return [...this.events.values()].filter((e) => e.slug.value.includes(query));
  }
  async findGraphAround(): Promise<EventGraph> {
    throw new Error("not used");
  }
  async saveEvent(): Promise<void> {}
  async deleteEvent(): Promise<void> {}
  async saveLink(): Promise<void> {}
  async deleteLink(): Promise<void> {}
}

describe("LinkExistingEvent", () => {
  let repo: InMemoryIssueRepository;
  let graphs: InMemoryGraphRepository;
  let createDraft: CreateIssueDraft;
  let link: LinkExistingEvent;

  const seed = (): Promise<Issue> => createDraft.execute(meta(), "focal");

  beforeEach(() => {
    repo = new InMemoryIssueRepository();
    graphs = new InMemoryGraphRepository();
    const c = container.createChildContainer();
    c.register(TOKENS.ISSUE_REPOSITORY, { useValue: repo });
    c.register(TOKENS.EVENT_GRAPH_REPOSITORY, { useValue: graphs });
    c.register(TOKENS.ISSUE_INPUT_MAPPER, { useClass: IssueInputMapper });
    c.register(TOKENS.ISSUE_COMMAND_MAPPER, { useClass: IssueCommandMapper });
    c.register(TOKENS.ISSUE_DRAFT_MAPPER, { useClass: IssueDraftMapper });
    createDraft = c.resolve(CreateIssueDraft);
    link = c.resolve(LinkExistingEvent);
  });

  it("正常系: 既存事象を原因として焦点にぶら下げて足す", async () => {
    await seed();
    graphs.events.set("e-cause", sampleEvent("e-cause"));

    const issue = await link.execute("i1", "e-cause", NodePosition.Cause);

    const node = issue.causalMap.nodes.find((n) => n.id === "e-cause");
    expect(node?.position).toBe(NodePosition.Cause);
    expect(node?.parentId).toBe("focal");
    expect(node?.title).toEqual({ en: "Event e-cause", ja: "事象 e-cause" });
    expect(node?.confidence.value).toBe(72);
  });

  it("正常系: 既存事象を未来として足す", async () => {
    await seed();
    graphs.events.set("e-future", sampleEvent("e-future"));
    const issue = await link.execute("i1", "e-future", NodePosition.Future);
    expect(issue.causalMap.nodes.find((n) => n.id === "e-future")?.position).toBe(
      NodePosition.Future,
    );
  });

  it("異常系: 既にこの地図にある事象は拒否する（二重リンクしない）", async () => {
    await seed();
    graphs.events.set("e-cause", sampleEvent("e-cause"));
    await link.execute("i1", "e-cause", NodePosition.Cause);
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
