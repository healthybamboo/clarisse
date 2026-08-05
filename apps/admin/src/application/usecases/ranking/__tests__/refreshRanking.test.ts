import "reflect-metadata";
import {
  Category,
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  Issue,
  NodePosition,
  PublishStatus,
  Slug,
} from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { PagePathViews, PageViewQuery } from "../../../ports/pageViewSource.ts";
import { InMemoryIssueRepository } from "../../issue/__tests__/inMemoryIssueRepository.ts";
import type { RankedTopic } from "../rankedTopic.ts";
import { RefreshRanking } from "../refreshRanking.ts";

/** 焦点ノード 1 つの妥当な Issue。 */
function issue(id: string, slug: string, titleJa: string, status: PublishStatus): Issue {
  return new Issue({
    id,
    slug: new Slug(slug),
    categoryId: "cat-econ",
    title: { en: titleJa, ja: titleJa },
    lead: { en: "lead", ja: "リード" },
    status,
    publishedAt: "2026-07-01T00:00:00Z",
    heroImageUrl: null,
    causalMap: new CausalMap({
      nodes: [
        new CausalNode({
          id: `${id}-focal`,
          position: NodePosition.Focal,
          title: { en: "f", ja: "焦点" },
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

const CATEGORY = new Category({
  id: "cat-econ",
  slug: new Slug("economy"),
  name: { en: "Economy", ja: "経済" },
  colorToken: "--cat-economy",
  status: PublishStatus.Published,
});

/** 与えたパス実績を返すだけの計測 fake。 */
class FakePageViews {
  readonly queries: PageViewQuery[] = [];
  constructor(private readonly rows: PagePathViews[]) {}
  async topPaths(query: PageViewQuery): Promise<PagePathViews[]> {
    this.queries.push(query);
    return this.rows;
  }
}

/** 配信されたランキングを記録するだけの fake。 */
class RecordingPublisher {
  calls: RankedTopic[][] = [];
  async replace(entries: readonly RankedTopic[]): Promise<void> {
    this.calls.push([...entries]);
  }
}

/** カテゴリを返すだけの fake。 */
class FakeCategoryRepository {
  async findAll(): Promise<Category[]> {
    return [CATEGORY];
  }
}

function build(
  rows: PagePathViews[],
  issues: Issue[],
  readerBaseUrl: string | null = "https://clarisse.news",
) {
  const repo = new InMemoryIssueRepository();
  for (const one of issues) repo.store.set(one.id, one);
  const pageViews = new FakePageViews(rows);
  const publisher = new RecordingPublisher();
  const c = container.createChildContainer();
  c.register(TOKENS.PAGE_VIEW_SOURCE, { useValue: pageViews });
  c.register(TOKENS.ISSUE_REPOSITORY, { useValue: repo });
  c.register(TOKENS.CATEGORY_REPOSITORY, { useValue: new FakeCategoryRepository() });
  c.register(TOKENS.RANKING_PUBLISHER, { useValue: publisher });
  c.register(TOKENS.CLOCK, { useValue: { nowIso: () => "2026-08-05T00:00:00.000Z" } });
  // `useValue: null` は tsyringe が「未登録」とみなす。本番の container と同じく factory で渡す。
  c.register(TOKENS.READER_BASE_URL, { useFactory: () => readerBaseUrl });
  return { usecase: c.resolve(RefreshRanking), pageViews, publisher };
}

describe("RefreshRanking", () => {
  beforeEach(() => {
    container.reset();
  });

  it("正常系: 閲覧の多い順に公開中の記事だけを並べて配信する", async () => {
    const rows: PagePathViews[] = [
      { path: "/", visits: 40, views: 900 },
      { path: "/issues/yen-160", visits: 2, views: 200 },
      { path: "/terms", visits: 1, views: 90 },
      // サイト内リンクからしか読まれていない記事（visits=0）も順位に入る。
      { path: "/issues/chip-plant", visits: 0, views: 80 },
    ];
    const { usecase, publisher } = build(rows, [
      issue("i-yen", "yen-160", "円安", PublishStatus.Published),
      issue("i-chip", "chip-plant", "新工場", PublishStatus.Published),
    ]);

    const result = await usecase.execute();

    // 記事以外（トップ・規約）は順位に混ぜない。
    expect(publisher.calls[0]?.map((e) => [e.rank, e.topicId, e.views])).toEqual([
      [1, "i-yen", 200],
      [2, "i-chip", 80],
    ]);
    expect(result.matched).toBe(2);
    expect(result.paths).toBe(4);
  });

  it("正常系: カテゴリ名を出典ラベルとして添える", async () => {
    const { usecase, publisher } = build(
      [{ path: "/issues/yen-160", visits: 10, views: 10 }],
      [issue("i-yen", "yen-160", "円安", PublishStatus.Published)],
    );

    await usecase.execute();

    expect(publisher.calls[0]?.[0]?.sourceName).toEqual({ en: "Economy", ja: "経済" });
  });

  it("異常系: 公開中でない記事は順位に入れない（押しても読めない導線を作らない）", async () => {
    const { usecase, publisher } = build(
      [
        { path: "/issues/draft-one", visits: 999, views: 999 },
        { path: "/issues/yen-160", visits: 10, views: 10 },
      ],
      [
        issue("i-draft", "draft-one", "下書き", PublishStatus.Draft),
        issue("i-yen", "yen-160", "円安", PublishStatus.Published),
      ],
    );

    await usecase.execute();

    expect(publisher.calls[0]?.map((e) => e.topicId)).toEqual(["i-yen"]);
  });

  it("異常系: 1 件も解決できなければ配信しない（前回の順位を残す）", async () => {
    // 計測を繋いだ直後やビーコンが落ちている間に、順位を空にして読者から消さない。
    const { usecase, publisher } = build([{ path: "/", visits: 10, views: 10 }], []);

    const result = await usecase.execute();

    expect(publisher.calls).toEqual([]);
    expect(result.published).toBe(0);
    expect(result.paths).toBe(1);
  });

  it("正常系: 集計期間を過去 7 日で問い合わせる", async () => {
    const { usecase, pageViews } = build([], []);

    const result = await usecase.execute();

    expect(pageViews.queries[0]?.untilIso).toBe("2026-08-05T00:00:00.000Z");
    expect(pageViews.queries[0]?.sinceIso).toBe("2026-07-29T00:00:00.000Z");
    expect(result.windowDays).toBe(7);
  });
  it("正常系: 外部流入が 0 の記事でも PV が多ければ上位に来る", async () => {
    // Web Analytics の visits は「サイトの外から入ってきた回数」なので、トップや一覧から辿って
    // 読まれた記事は 0 のままになる。visits で並べると記事の大半が 0 で並んで順位が付かない
    // （実データで確認済み）。順位は PV で決める。
    const { usecase, publisher } = build(
      [
        { path: "/issues/entry-page", visits: 9, views: 3 },
        { path: "/issues/read-inside", visits: 0, views: 30 },
      ],
      [
        issue("i-entry", "entry-page", "入口", PublishStatus.Published),
        issue("i-inside", "read-inside", "中で読まれた", PublishStatus.Published),
      ],
    );

    await usecase.execute();

    expect(publisher.calls[0]?.map((e) => e.topicId)).toEqual(["i-inside", "i-entry"]);
  });
  it("正常系: 自分の配信先ホストだけを集計する（本番の順位に stg を混ぜない）", async () => {
    // 1 つの計測サイトが本番と staging の両方を覆っていることがある（実際にそうなっていた）。
    // 絞らないと、動作確認で踏んだ stg の閲覧が本番の順位を埋めてしまう。
    const { usecase, pageViews } = build([], [], "https://clarisse.news");

    const result = await usecase.execute();

    expect(pageViews.queries[0]?.host).toBe("clarisse.news");
    expect(result.host).toBe("clarisse.news");
  });

  it("異常系: reader の基底 URL が無ければホストで絞らない（絞れていないことを結果に残す）", async () => {
    const { usecase, pageViews } = build([], [], null);

    const result = await usecase.execute();

    expect(pageViews.queries[0]?.host).toBeNull();
    expect(result.host).toBeNull();
  });
});
