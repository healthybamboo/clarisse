import "reflect-metadata";
import { Category, PublishStatus, Slug } from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type {
  AiCredentialRepository,
  AiCredentialSummary,
} from "../../../ports/aiCredentialRepository.ts";
import type { AiSettingsRepository } from "../../../ports/aiSettingsRepository.ts";
import type { CategoryRepository } from "../../../ports/categoryRepository.ts";
import type { IssueDraftGenerator } from "../../../ports/issueDraftGenerator.ts";
import type { IssueDraftGeneratorRegistry } from "../../../ports/issueDraftGeneratorRegistry.ts";
import type {
  TrendCandidate,
  TrendDiscoverer,
  TrendDiscovery,
  TrendDiscoveryRequest,
} from "../../../ports/trendDiscoverer.ts";
import type { TrendDiscovererRegistry } from "../../../ports/trendDiscovererRegistry.ts";
import { AiProvider } from "../../aiSettings/aiProvider.ts";
import type { AiSettings } from "../../aiSettings/aiSettings.ts";
import { GetAiSettings } from "../../aiSettings/getAiSettings.ts";
import { DiscoverTrends } from "../discoverTrends.ts";

/** テスト用のカテゴリ（先頭は「速報」＝以前は全候補が当たっていた選択肢）。 */
function category(id: string, slug: string, en: string, ja: string): Category {
  return new Category({
    id,
    slug: new Slug(slug),
    name: { en, ja },
    colorToken: `--cat-${slug}`,
    status: PublishStatus.Published,
  });
}

const CATEGORIES = [
  category("cat-breaking", "breaking", "Breaking", "速報"),
  category("cat-econ", "economy", "Economy", "経済"),
  category("cat-tech", "technology", "Technology", "テクノロジー"),
];

class FakeDiscoverer implements TrendDiscoverer {
  readonly requests: TrendDiscoveryRequest[] = [];
  constructor(
    private readonly value: TrendCandidate[],
    private readonly sourceCount: number | null = 3,
  ) {}
  async discover(request: TrendDiscoveryRequest): Promise<TrendDiscovery> {
    this.requests.push(request);
    return { candidates: this.value, sourceCount: this.sourceCount };
  }
}

/** find(provider) が discoverer を返すか null かを切り替えられる fake registry。 */
class FakeRegistry implements TrendDiscovererRegistry {
  askedProviders: AiProvider[] = [];
  constructor(private readonly discoverer: TrendDiscoverer | null) {}
  async find(provider: AiProvider): Promise<TrendDiscoverer | null> {
    this.askedProviders.push(provider);
    return this.discoverer;
  }
}

class FakeCredentialRepository implements AiCredentialRepository {
  canStore(): boolean {
    return false;
  }
  async listSummaries(): Promise<AiCredentialSummary[]> {
    return [];
  }
  async findApiKey(): Promise<string | null> {
    return null;
  }
  async save(): Promise<void> {}
  async delete(): Promise<void> {}
}

class FakeAiSettingsRepository implements AiSettingsRepository {
  constructor(private readonly stored: AiSettings | null = null) {}
  async load(): Promise<AiSettings | null> {
    return this.stored;
  }
  async save(): Promise<void> {}
}

/** 登録済みカテゴリを返すだけの fake（照合先）。 */
class FakeCategoryRepository implements CategoryRepository {
  constructor(private readonly stored: Category[] = CATEGORIES) {}
  async findAll(): Promise<Category[]> {
    return this.stored;
  }
  async findById(): Promise<Category | null> {
    return null;
  }
  async save(): Promise<void> {}
  async delete(): Promise<void> {}
}

/** GetAiSettings が使えるプロバイダを解決できるよう、Anthropic 利用可を模す。 */
class FakeGeneratorRegistry implements IssueDraftGeneratorRegistry {
  async availableProviders(): Promise<AiProvider[]> {
    return [AiProvider.Anthropic];
  }
  async find(): Promise<IssueDraftGenerator | null> {
    return null;
  }
}

function build(
  registry: TrendDiscovererRegistry,
  categories: Category[] = CATEGORIES,
): DiscoverTrends {
  const c = container.createChildContainer();
  c.register(TOKENS.TREND_DISCOVERER_REGISTRY, { useValue: registry });
  c.register(TOKENS.ISSUE_DRAFT_GENERATOR_REGISTRY, { useValue: new FakeGeneratorRegistry() });
  c.register(TOKENS.AI_SETTINGS_REPOSITORY, { useValue: new FakeAiSettingsRepository() });
  c.register(TOKENS.AI_CREDENTIAL_REPOSITORY, { useValue: new FakeCredentialRepository() });
  c.register(TOKENS.CATEGORY_REPOSITORY, { useValue: new FakeCategoryRepository(categories) });
  c.register(TOKENS.GET_AI_SETTINGS, { useClass: GetAiSettings });
  // 鮮度の判定に使う「いま」。候補の日付（2026-07-28）が期間内になるよう固定する。
  c.register(TOKENS.CLOCK, { useValue: { nowIso: () => "2026-07-29T00:00:00Z" } });
  return c.resolve(DiscoverTrends);
}

describe("DiscoverTrends", () => {
  beforeEach(() => {
    container.reset();
  });

  it("正常系: 発見器が返した候補を返し、AI のカテゴリ名を登録済みカテゴリの ID に解決する", async () => {
    const candidates: TrendCandidate[] = [
      {
        headline: "円安が加速",
        summary: "日米金利差でドル高円安が進む。",
        occurredOn: "2026-07-28",
        category: "Economy",
      },
      {
        headline: "AI 規制の議論",
        summary: "各国で生成 AI の規制案が相次ぐ。",
        occurredOn: "2026-07-28",
        category: "技術",
      },
    ];
    const { trends } = await build(new FakeRegistry(new FakeDiscoverer(candidates))).execute();
    expect(trends).toEqual([
      {
        headline: "円安が加速",
        summary: "日米金利差でドル高円安が進む。",
        occurredOn: "2026-07-28",
        categoryId: "cat-econ",
      },
      // 「技術」は登録名（Technology / テクノロジー）と一致しないので未選択に落とす。
      {
        headline: "AI 規制の議論",
        summary: "各国で生成 AI の規制案が相次ぐ。",
        occurredOn: "2026-07-28",
        categoryId: null,
      },
    ]);
  });

  it("正常系: 一致しないカテゴリを先頭（速報）に寄せない", async () => {
    const candidates: TrendCandidate[] = [
      {
        headline: "何かの話題",
        summary: "要点。",
        occurredOn: "2026-07-28",
        category: "Entertainment",
      },
      { headline: "別の話題", summary: "要点。", occurredOn: "2026-07-28", category: null },
    ];
    const { trends } = await build(new FakeRegistry(new FakeDiscoverer(candidates))).execute();
    expect(trends.map((trend) => trend.categoryId)).toEqual([null, null]);
  });

  it("正常系: 登録済みカテゴリの表示名を選択肢として発見器に渡す", async () => {
    const discoverer = new FakeDiscoverer([]);
    await build(new FakeRegistry(discoverer)).execute();
    expect(discoverer.requests[0]?.categories).toEqual(["Breaking", "Economy", "Technology"]);
  });

  it("正常系: 設定の実効プロバイダで発見器を引く", async () => {
    const registry = new FakeRegistry(new FakeDiscoverer([]));
    await build(registry).execute();
    // FakeGeneratorRegistry が Anthropic 利用可を返すので、実効プロバイダは Anthropic。
    expect(registry.askedProviders).toEqual([AiProvider.Anthropic]);
  });

  it("異常系: そのプロバイダが Web 検索に未対応なら拒否する", async () => {
    await expect(build(new FakeRegistry(null)).execute()).rejects.toThrow(/未対応/);
  });

  it("正常系: 期間より古い候補は落とす（モデルの申告を信じない）", async () => {
    // 古い出来事を中心に据えた記事は「いまの話」にならない。ここで落とさないと後段では戻せない。
    const usecase = build(
      new FakeRegistry(
        new FakeDiscoverer([
          { headline: "新しい話題", summary: "s", occurredOn: "2026-07-27", category: "Economy" },
          { headline: "古い話題", summary: "s", occurredOn: "2025-03-01", category: "Economy" },
        ]),
      ),
    );

    const { trends } = await usecase.execute();

    expect(trends.map((trend) => trend.headline)).toEqual(["新しい話題"]);
  });

  it("正常系: 日付が分からない候補も落とす", async () => {
    // 通すと、日付を書かないだけで古いニュースが素通りしてしまう。
    const usecase = build(
      new FakeRegistry(
        new FakeDiscoverer([
          { headline: "日付不明", summary: "s", occurredOn: null, category: "Economy" },
        ]),
      ),
    );

    expect((await usecase.execute()).trends).toEqual([]);
  });

  it("正常系: 基準日と期間を発見器へ渡す", async () => {
    const discoverer = new FakeDiscoverer([]);
    await build(new FakeRegistry(discoverer)).execute();

    expect(discoverer.requests[0]?.asOfIso).toBe("2026-07-29T00:00:00Z");
    expect(discoverer.requests[0]?.withinDays).toBe(7);
  });

  it("正常系: AI が返した生の候補数と検索の出典数を持ち帰る", async () => {
    // 0 件で終わった回の原因（検索が空 / AI が候補なしと判断 / 鮮度で全滅）を切り分けるための材料。
    const outcome = await build(
      new FakeRegistry(
        new FakeDiscoverer(
          [
            { headline: "新しい話題", summary: "s", occurredOn: "2026-07-28", category: "Economy" },
            { headline: "古い話題", summary: "s", occurredOn: "2025-03-01", category: "Economy" },
          ],
          5,
        ),
      ),
    ).execute();

    expect(outcome.trends).toHaveLength(1);
    expect(outcome.returned).toBe(2);
    expect(outcome.sourceCount).toBe(5);
  });

  it("正常系: 出典数を把握できない経路なら不明（null）のまま持ち帰る", async () => {
    // 0 件（＝検索が空）と不明を混同すると、原因の切り分けを誤らせる。
    const outcome = await build(new FakeRegistry(new FakeDiscoverer([], null))).execute();

    expect(outcome.sourceCount).toBeNull();
    expect(outcome.returned).toBe(0);
  });

  it("正常系: 期間を指定すればその日数で絞る", async () => {
    const usecase = build(
      new FakeRegistry(
        new FakeDiscoverer([
          { headline: "10 日前", summary: "s", occurredOn: "2026-07-19", category: "Economy" },
        ]),
      ),
    );

    expect((await usecase.execute()).trends).toEqual([]);
    expect(
      (await usecase.execute({ withinDays: 14 })).trends.map((trend) => trend.headline),
    ).toEqual(["10 日前"]);
  });
});
