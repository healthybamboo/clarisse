import "reflect-metadata";
import type { Category, Issue } from "@clarisse/domain";
import {
  Category as CategoryClass,
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  Issue as IssueClass,
  NodePosition,
  PublishStatus,
  Slug,
} from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { CategoryRepository } from "../../../ports/categoryRepository.ts";
import type { IssuePublisher } from "../../../ports/issuePublisher.ts";
import type { IssueRepository } from "../../../ports/issueRepository.ts";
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
  constructor(private readonly issue: Issue | null) {}
  async findAll(): Promise<Issue[]> {
    return this.issue ? [this.issue] : [];
  }
  async findById(): Promise<Issue | null> {
    return this.issue;
  }
  async save(): Promise<void> {}
  async delete(): Promise<void> {}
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

class SpyPublisher implements IssuePublisher {
  published: Array<{ issueId: string; categoryId: string }> = [];
  async publish(issue: Issue, category: Category): Promise<void> {
    this.published.push({ issueId: issue.id, categoryId: category.id });
  }
  async unpublish(): Promise<void> {}
}

function build(issue: Issue | null, category: Category | null) {
  const publisher = new SpyPublisher();
  const c = container.createChildContainer();
  c.register(TOKENS.ISSUE_REPOSITORY, { useValue: new FakeIssueRepository(issue) });
  c.register(TOKENS.CATEGORY_REPOSITORY, { useValue: new FakeCategoryRepository(category) });
  c.register(TOKENS.ISSUE_PUBLISHER, { useValue: publisher });
  return { usecase: c.resolve(PublishIssues), publisher };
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
});
