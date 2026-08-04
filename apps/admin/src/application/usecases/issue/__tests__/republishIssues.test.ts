import "reflect-metadata";
import type { Category, Event, EventGraph as EventGraphType, Issue } from "@clarisse/domain";
import {
  Category as CategoryClass,
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  EventGraph,
  Issue as IssueClass,
  NodePosition,
  PublishStatus,
  Slug,
} from "@clarisse/domain";
import { container } from "tsyringe";
import { describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { DeliveryRecord } from "../../../delivery/deliveryRecord.ts";
import type { CategoryRepository } from "../../../ports/categoryRepository.ts";
import type { Clock } from "../../../ports/clock.ts";
import type { EventGraphPublisher } from "../../../ports/eventGraphPublisher.ts";
import type { EventGraphRepository } from "../../../ports/eventGraphRepository.ts";
import type { IssuePublisher } from "../../../ports/issuePublisher.ts";
import type { IssueRepository } from "../../../ports/issueRepository.ts";
import type { HeroImageEntry } from "../heroImageEntry.ts";
import { RepublishIssues } from "../republishIssues.ts";

function issue(id: string, status: PublishStatus): Issue {
  return new IssueClass({
    id,
    slug: new Slug(id),
    categoryId: "c1",
    title: { en: id, ja: id },
    lead: { en: "", ja: "" },
    status,
    publishedAt: null,
    heroImageUrl: null,
    causalMap: new CausalMap({
      nodes: [
        new CausalNode({
          id: `${id}-focal`,
          position: NodePosition.Focal,
          title: { en: "f", ja: "f" },
          description: { en: "", ja: "" },
          confidence: new Confidence(90),
          label: EpistemicLabel.Fact,
          parentId: null,
          order: 0,
        }),
      ],
      edges: [],
    }),
  });
}

class FakeIssues implements IssueRepository {
  async findHeroImages(): Promise<HeroImageEntry[]> {
    return [];
  }

  /** 最終適用日時を記録した Issue の ID。 */
  readonly marks: string[] = [];
  constructor(private readonly issues: Issue[]) {}
  async findAll(): Promise<Issue[]> {
    return this.issues;
  }
  async findById(id: string): Promise<Issue | null> {
    return this.issues.find((i) => i.id === id) ?? null;
  }
  async save(): Promise<void> {}
  async delete(): Promise<void> {}
  async findDeliveryRecords(): Promise<DeliveryRecord[]> {
    return [];
  }
  async findDeliveryRecord(): Promise<DeliveryRecord | null> {
    return null;
  }
  async markPublished(id: string): Promise<void> {
    this.marks.push(id);
  }
  async clearPublishedMark(): Promise<void> {}
}

class FakeCategories implements CategoryRepository {
  constructor(private readonly category: Category | null) {}
  async findAll(): Promise<Category[]> {
    return this.category ? [this.category] : [];
  }
  async findById(): Promise<Category | null> {
    return this.category;
  }
  async save(): Promise<void> {}
  async delete(): Promise<void> {}
}

class SpyPublisher implements IssuePublisher {
  published: string[] = [];
  constructor(private readonly failOn: string | null = null) {}
  async publish(target: Issue): Promise<void> {
    if (target.id === this.failOn) throw new Error(`wrangler が落ちました: ${target.id}`);
    this.published.push(target.id);
  }
  async unpublish(): Promise<void> {}
}

class NoopGraphRepository implements EventGraphRepository {
  async findEvent(): Promise<Event | null> {
    return null;
  }
  async findEventBySlug(): Promise<Event | null> {
    return null;
  }
  async findRecentEvents(): Promise<Event[]> {
    return [];
  }
  async searchEvents(): Promise<Event[]> {
    return [];
  }
  async findGraphAround(): Promise<EventGraphType> {
    return new EventGraph({ events: [], links: [] });
  }
  async saveEvent(): Promise<void> {}
  async deleteEvent(): Promise<void> {}
  async saveLink(): Promise<void> {}
  async deleteLink(): Promise<void> {}
}

class NoopGraphPublisher implements EventGraphPublisher {
  async publish(): Promise<void> {}
  async unpublish(): Promise<void> {}
}

/** 決定的な時刻を返す {@link Clock} fake。 */
class FixedClock implements Clock {
  nowIso(): string {
    return "2026-07-29T10:00:00.000Z";
  }
}

function build(issues: Issue[], failOn: string | null = null) {
  const publisher = new SpyPublisher(failOn);
  const repository = new FakeIssues(issues);
  const c = container.createChildContainer();
  c.register(TOKENS.ISSUE_REPOSITORY, { useValue: repository });
  c.register(TOKENS.CLOCK, { useValue: new FixedClock() });
  c.register(TOKENS.CATEGORY_REPOSITORY, {
    useValue: new FakeCategories(
      new CategoryClass({
        id: "c1",
        slug: new Slug("economy"),
        name: { en: "Economy", ja: "経済" },
        colorToken: "cat-economy",
        status: PublishStatus.Published,
      }),
    ),
  });
  c.register(TOKENS.ISSUE_PUBLISHER, { useValue: publisher });
  c.register(TOKENS.EVENT_GRAPH_REPOSITORY, { useValue: new NoopGraphRepository() });
  c.register(TOKENS.EVENT_GRAPH_PUBLISHER, { useValue: new NoopGraphPublisher() });
  return { usecase: c.resolve(RepublishIssues), publisher, repository };
}

describe("RepublishIssues", () => {
  it("正常系: 公開済みだけを再 publish する（下書き・取り下げは触らない）", async () => {
    const { usecase, publisher } = build([
      issue("a", PublishStatus.Published),
      issue("b", PublishStatus.Draft),
      issue("c", PublishStatus.Published),
      issue("d", PublishStatus.Archived),
    ]);
    const result = await usecase.execute();
    expect(publisher.published).toEqual(["a", "c"]);
    expect(result.published).toEqual(["a", "c"]);
    expect(result.failed).toEqual([]);
  });

  it("正常系: 1 件失敗しても他は続行し、理由を集計して返す", async () => {
    const { usecase, publisher } = build(
      [
        issue("a", PublishStatus.Published),
        issue("b", PublishStatus.Published),
        issue("c", PublishStatus.Published),
      ],
      "b",
    );
    const result = await usecase.execute();
    expect(publisher.published).toEqual(["a", "c"]);
    expect(result.published).toEqual(["a", "c"]);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0].issueId).toBe("b");
    expect(result.failed[0].reason).toContain("wrangler が落ちました");
  });

  it("正常系: 一括再配信でも成功した分だけ最終適用日時を記録する", async () => {
    const { usecase, repository } = build(
      [issue("a", PublishStatus.Published), issue("b", PublishStatus.Published)],
      "b",
    );
    await usecase.execute();
    expect(repository.marks).toEqual(["a"]);
  });

  it("正常系: 公開済みが 1 件も無ければ何もしない", async () => {
    const { usecase, publisher } = build([issue("a", PublishStatus.Draft)]);
    const result = await usecase.execute();
    expect(publisher.published).toEqual([]);
    expect(result).toEqual({ published: [], failed: [] });
  });
});
