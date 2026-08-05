import "reflect-metadata";
import { Category, type Issue, PublishStatus, Region, RegionCode, Slug } from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { GenerationJobKind } from "../../../jobs/generationJobKind.ts";
import { GetCategories } from "../../category/getCategories.ts";
import { EnqueueGenerationJob } from "../../generationJob/enqueueGenerationJob.ts";
import type { NewGenerationJobCommand } from "../../generationJob/newGenerationJobCommand.ts";
import type {
  DiscoveredTrend,
  TrendDiscoveryOutcome,
  TrendDiscoveryQuery,
} from "../../issue/discoverTrends.ts";
import { DiscoverTrends } from "../../issue/discoverTrends.ts";
import { GetIssues } from "../../issue/getIssues.ts";
import type { IssueGenerationCommand } from "../../issue/issueGenerationCommand.ts";
import { buildTrendDiscardReport } from "../../issue/trendDiscardReport.ts";
import { GetRegions } from "../../region/getRegions.ts";
import { RunScheduledBatchGeneration } from "../runScheduledBatchGeneration.ts";

const TRIGGERED_AT = "2026-07-29T06:00:00.000Z";

/** カテゴリを 1 件組み立てる。 */
function category(id: string, slug: string, en: string, ja: string): Category {
  return new Category({
    id,
    slug: new Slug(slug),
    name: { en, ja },
    colorToken: `--cat-${slug}`,
    status: PublishStatus.Published,
  });
}

/** 既定 seed と同じく先頭が「速報」（取り違えると全部ここに寄る並び）。 */
const CATEGORIES = [
  category("cat-breaking", "breaking", "Breaking", "速報"),
  category("cat-econ", "economy", "Economy", "経済"),
  category("cat-tech", "technology", "Technology", "テクノロジー"),
];

/** 呼ばれた focus を記録し、候補を返す {@link DiscoverTrends} fake。 */
class RecordingDiscoverTrends {
  readonly queries: TrendDiscoveryQuery[] = [];
  /** AI がカテゴリを解決できなかった体（categoryId は常に null）。 */
  /** 鮮度で落ちた体にする件数（0 件だった回の記録を確かめるのに使う）。 */
  discardedDates: (string | null)[] = [];
  /** 検索が拾った出典数の体（不明な経路を模すなら `null`）。 */
  sourceCount: number | null = 4;
  async execute(query: TrendDiscoveryQuery = {}): Promise<TrendDiscoveryOutcome> {
    this.queries.push(query);
    const trends: DiscoveredTrend[] = Array.from({ length: query.count ?? 1 }, (_, index) => ({
      headline: `${query.focus} の話題 ${index + 1}`,
      summary: "要点。",
      occurredOn: "2026-07-28",
      categoryId: null,
    }));
    return {
      trends,
      returned: trends.length + this.discardedDates.length,
      sourceCount: this.sourceCount,
      discarded: buildTrendDiscardReport(this.discardedDates),
      duplicates: 0,
      withinDays: 7,
    };
  }
}

/** 積まれたジョブを記録するだけの {@link EnqueueGenerationJob} fake。 */
class RecordingEnqueue {
  readonly commands: NewGenerationJobCommand[] = [];
  async execute(command: NewGenerationJobCommand): Promise<{ id: string }> {
    this.commands.push(command);
    return { id: command.id };
  }
}

/** 連番の決定的な ID 発番。 */
class SequentialIds {
  private count = 0;
  next(): string {
    this.count += 1;
    return `id-${this.count}`;
  }
}

/** 登録済みカテゴリを返すだけの fake。 */
class FakeGetCategories {
  constructor(private readonly stored: Category[] = CATEGORIES) {}
  async execute(): Promise<Category[]> {
    return this.stored;
  }
}

/** 登録済み地域を返すだけの fake（既定は未登録＝地域を限定しない）。 */
class FakeGetRegions {
  constructor(private readonly stored: Region[] = []) {}
  async execute(): Promise<Region[]> {
    return this.stored;
  }
}

/** 既存記事を返すだけの fake（既定は 1 本も無い）。 */
class FakeGetIssues {
  constructor(private readonly stored: Issue[] = []) {}
  async execute(): Promise<Issue[]> {
    return this.stored;
  }
}

function build(
  categories: Category[] = CATEGORIES,
  regions: Region[] = [],
): {
  usecase: RunScheduledBatchGeneration;
  trends: RecordingDiscoverTrends;
  enqueue: RecordingEnqueue;
} {
  const trends = new RecordingDiscoverTrends();
  const enqueue = new RecordingEnqueue();
  const c = container.createChildContainer();
  c.register(GetCategories, {
    useValue: new FakeGetCategories(categories) as unknown as GetCategories,
  });
  c.register(GetRegions, { useValue: new FakeGetRegions(regions) as unknown as GetRegions });
  c.register(GetIssues, { useValue: new FakeGetIssues() as unknown as GetIssues });
  c.register(DiscoverTrends, { useValue: trends as unknown as DiscoverTrends });
  c.register(EnqueueGenerationJob, { useValue: enqueue as unknown as EnqueueGenerationJob });
  c.register(TOKENS.ID_GENERATOR, { useValue: new SequentialIds() });
  return { usecase: c.resolve(RunScheduledBatchGeneration), trends, enqueue };
}

/** 積まれたジョブから生成コマンドを取り出す。 */
function commandsOf(enqueue: RecordingEnqueue): IssueGenerationCommand[] {
  const params = enqueue.commands[0]?.params;
  if (params === undefined || params.kind !== GenerationJobKind.IssueDrafts) return [];
  return params.commands;
}

describe("RunScheduledBatchGeneration", () => {
  beforeEach(() => {
    container.reset();
  });

  it("正常系: 主題を拾ったカテゴリをそのまま割り当てる（全部が速報にならない）", async () => {
    const { usecase, enqueue } = build();

    const result = await usecase.execute(6, TRIGGERED_AT);

    expect(result.queued).toBe(6);
    const assigned = commandsOf(enqueue).map((command) => command.categoryId);
    // 3 カテゴリ × 2 本ずつ。先頭カテゴリ（速報）に偏らない。
    expect(assigned).toEqual([
      "cat-breaking",
      "cat-breaking",
      "cat-econ",
      "cat-econ",
      "cat-tech",
      "cat-tech",
    ]);
    expect(new Set(assigned).size).toBe(3);
  });

  it("正常系: カテゴリごとにその分野へ絞ってトレンドを拾う", async () => {
    const { usecase, trends } = build();

    await usecase.execute(6, TRIGGERED_AT);

    expect(trends.queries.map((query) => query.focus)).toEqual([
      "Breaking",
      "Economy",
      "Technology",
    ]);
  });

  it("正常系: 公開済みのカテゴリだけを対象にする", async () => {
    const draft = new Category({
      id: "cat-draft",
      slug: new Slug("draft"),
      name: { en: "Draft", ja: "下書き" },
      colorToken: "--cat-draft",
      status: PublishStatus.Draft,
    });
    const { usecase, enqueue } = build([...CATEGORIES, draft]);

    await usecase.execute(3, TRIGGERED_AT);

    expect(commandsOf(enqueue).map((command) => command.categoryId)).toEqual([
      "cat-breaking",
      "cat-econ",
      "cat-tech",
    ]);
  });
  it("正常系: 登録されている地域を横断して拾う（日本のニュースが出ない原因を潰す）", async () => {
    // 地域を渡さないと検索は英語圏の世界ニュースに寄り、国内ニュースが一切出てこない。
    const regions = [
      new Region({ id: "r-jp", code: RegionCode.Japan, name: { en: "Japan", ja: "日本" } }),
      new Region({
        id: "r-intl",
        code: RegionCode.International,
        name: { en: "International", ja: "国際" },
      }),
    ];
    const { usecase, trends } = build(CATEGORIES, regions);

    const result = await usecase.execute(6, TRIGGERED_AT);

    const codes = trends.queries.map((query) => query.region?.code ?? null);
    expect(codes).toContain(RegionCode.Japan);
    expect(new Set(codes).size).toBe(2);
    expect(result.regions).toBe(2);
  });

  it("正常系: 地域が未登録なら地域を指定しない（これまでどおり動く）", async () => {
    const { usecase, trends } = build();

    const result = await usecase.execute(3, TRIGGERED_AT);

    expect(trends.queries.every((query) => (query.region ?? null) === null)).toBe(true);
    expect(result.regions).toBe(0);
  });

  it("正常系: すでに採った主題を次のカテゴリへ渡す（同じ出来事を重ねて作らない）", async () => {
    const { usecase, trends } = build();

    await usecase.execute(6, TRIGGERED_AT);

    // 1 カテゴリ目は除外なし、2 カテゴリ目からは直前までに採った主題が渡る。
    expect(trends.queries[0]?.exclude ?? []).toEqual([]);
    expect(trends.queries[1]?.exclude ?? []).toContain("Breaking の話題 1");
  });
});
