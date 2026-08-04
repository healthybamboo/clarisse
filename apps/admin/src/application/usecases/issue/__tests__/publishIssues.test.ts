import "reflect-metadata";
import type { Category, Event, Issue } from "@clarisse/domain";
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
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { DeliveryRecord } from "../../../delivery/deliveryRecord.ts";
import type { CategoryRepository } from "../../../ports/categoryRepository.ts";
import type { Clock } from "../../../ports/clock.ts";
import type { EventGraphPublisher } from "../../../ports/eventGraphPublisher.ts";
import type { EventGraphRepository } from "../../../ports/eventGraphRepository.ts";
import type { IssuePublisher } from "../../../ports/issuePublisher.ts";
import type { IssueRepository } from "../../../ports/issueRepository.ts";
import type { HeroImageEntry } from "../heroImageEntry.ts";
import { PublishClosureError } from "../publishClosureError.ts";
import { PublishIssues } from "../publishIssues.ts";

function makeIssue(status: PublishStatus): Issue {
  return new IssueClass({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "", ja: "" },
    status,
    publishedAt: "2026-07-15T00:00:00Z",
    heroImageUrl: null,
    causalMap: new CausalMap({
      nodes: [
        new CausalNode({
          id: "focal",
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

function makeCategory(status: PublishStatus): Category {
  return new CategoryClass({
    id: "c1",
    slug: new Slug("economy"),
    name: { en: "Economy", ja: "経済" },
    colorToken: "cat-economy",
    status,
  });
}

class FakeIssueRepository implements IssueRepository {
  async findHeroImages(): Promise<HeroImageEntry[]> {
    return [];
  }

  /** 最終適用日時が記録された `(issueId, 時刻)` の履歴。 */
  readonly marks: Array<{ id: string; at: string }> = [];
  constructor(private readonly issue: Issue | null) {}
  async findAll(): Promise<Issue[]> {
    return this.issue ? [this.issue] : [];
  }
  async findById(): Promise<Issue | null> {
    return this.issue;
  }
  async save(): Promise<void> {}
  async delete(): Promise<void> {}
  async findDeliveryRecords(): Promise<DeliveryRecord[]> {
    return [];
  }
  async findDeliveryRecord(): Promise<DeliveryRecord | null> {
    return null;
  }
  async markPublished(id: string, publishedAtIso: string): Promise<void> {
    this.marks.push({ id, at: publishedAtIso });
  }
  async clearPublishedMark(): Promise<void> {}
}

/** 決定的な時刻を返す {@link Clock} fake。 */
class FixedClock implements Clock {
  constructor(private readonly value: string) {}
  nowIso(): string {
    return this.value;
  }
}

class FakeCategoryRepository implements CategoryRepository {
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

class SpyGraphRepository implements EventGraphRepository {
  constructor(private readonly graph: EventGraph) {}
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
  async findGraphAround(): Promise<EventGraph> {
    return this.graph;
  }
  async saveEvent(): Promise<void> {}
  async deleteEvent(): Promise<void> {}
  async saveLink(): Promise<void> {}
  async deleteLink(): Promise<void> {}
}

class SpyGraphPublisher implements EventGraphPublisher {
  published: string[] = [];
  async publish(focalEventId: string): Promise<void> {
    this.published.push(focalEventId);
  }
  async unpublish(): Promise<void> {}
}

class SpyPublisher implements IssuePublisher {
  published: Array<{ issueId: string; categoryId: string }> = [];
  async publish(issue: Issue, category: Category): Promise<void> {
    this.published.push({ issueId: issue.id, categoryId: category.id });
  }
  async unpublish(): Promise<void> {}
}

/** publish が最終適用日時に書く固定時刻。 */
const PUBLISHED_AT = "2026-07-29T10:00:00.000Z";

function build(issue: Issue | null, category: Category | null) {
  const publisher = new SpyPublisher();
  const graphPublisher = new SpyGraphPublisher();
  const issues = new FakeIssueRepository(issue);
  const c = container.createChildContainer();
  c.register(TOKENS.ISSUE_REPOSITORY, { useValue: issues });
  c.register(TOKENS.CLOCK, { useValue: new FixedClock(PUBLISHED_AT) });
  c.register(TOKENS.CATEGORY_REPOSITORY, { useValue: new FakeCategoryRepository(category) });
  c.register(TOKENS.ISSUE_PUBLISHER, { useValue: publisher });
  c.register(TOKENS.EVENT_GRAPH_REPOSITORY, {
    useValue: new SpyGraphRepository(new EventGraph({ events: [], links: [] })),
  });
  c.register(TOKENS.EVENT_GRAPH_PUBLISHER, { useValue: graphPublisher });
  return { usecase: c.resolve(PublishIssues), publisher, graphPublisher, issues };
}

describe("PublishIssues", () => {
  let published: Issue;
  let publishedCategory: Category;

  beforeEach(() => {
    published = makeIssue(PublishStatus.Published);
    publishedCategory = makeCategory(PublishStatus.Published);
  });

  it("正常系: 公開済み Issue と公開済み Category なら publisher へ写像する", async () => {
    const { usecase, publisher } = build(published, publishedCategory);
    await usecase.execute("i1");
    expect(publisher.published).toEqual([{ issueId: "i1", categoryId: "c1" }]);
  });

  it("異常系: Issue が存在しないと拒否する", async () => {
    const { usecase, publisher } = build(null, publishedCategory);
    await expect(usecase.execute("i1")).rejects.toThrow(/イシューが見つかりません/);
    expect(publisher.published).toHaveLength(0);
  });

  it("異常系: Issue が公開状態でないと、次の操作が分かる日本語の理由で拒否する", async () => {
    const { usecase, publisher } = build(makeIssue(PublishStatus.Draft), publishedCategory);
    // 編集者はフラッシュに出た文だけで次の操作（メタタブで公開にして保存）へ辿り着ける必要がある。
    await expect(usecase.execute("i1")).rejects.toThrow(
      /「メタ」タブで公開状態を「公開」にして保存/,
    );
    expect(publisher.published).toHaveLength(0);
  });

  it("異常系: 参照 Category が未公開だと PublishClosureError（閉包違反・写像しない）", async () => {
    const { usecase, publisher } = build(published, makeCategory(PublishStatus.Draft));
    await expect(usecase.execute("i1")).rejects.toBeInstanceOf(PublishClosureError);
    expect(publisher.published).toHaveLength(0);
  });

  it("異常系: 参照 Category が存在しないと PublishClosureError", async () => {
    const { usecase } = build(published, null);
    await expect(usecase.execute("i1")).rejects.toBeInstanceOf(PublishClosureError);
  });

  it("正常系: 焦点が設定されていれば事象グラフも配信へ写す", async () => {
    const focused = new IssueClass({ ...published, focalEventId: "ev-focal" });
    const { usecase, graphPublisher } = build(focused, publishedCategory);
    await usecase.execute("i1");
    expect(graphPublisher.published).toEqual(["ev-focal"]);
  });

  it("正常系: 焦点が未設定（移行中）なら事象グラフは写さない", async () => {
    const { usecase, graphPublisher } = build(published, publishedCategory);
    await usecase.execute("i1");
    expect(graphPublisher.published).toEqual([]);
  });

  it("正常系: 配信に成功したら最終適用日時を記録する（一覧で「適用済み」と出せる）", async () => {
    const { usecase, issues } = build(published, publishedCategory);
    await usecase.execute("i1");
    expect(issues.marks).toEqual([{ id: "i1", at: PUBLISHED_AT }]);
  });

  it("異常系: 配信を拒否したら最終適用日時を記録しない（未適用のままにする）", async () => {
    const { usecase, issues } = build(makeIssue(PublishStatus.Draft), publishedCategory);
    await expect(usecase.execute("i1")).rejects.toThrow();
    expect(issues.marks).toHaveLength(0);
  });
});
