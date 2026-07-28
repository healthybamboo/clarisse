import "reflect-metadata";
import { EpistemicLabel, NodePosition, PublishStatus } from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type {
  AiCredentialRepository,
  AiCredentialSummary,
} from "../../../ports/aiCredentialRepository.ts";
import type { AiSettingsRepository } from "../../../ports/aiSettingsRepository.ts";
import type { IdGenerator } from "../../../ports/idGenerator.ts";
import type {
  GeneratedCausalNode,
  GeneratedIssueDraft,
  IssueDraftGenerator,
  IssueDraftRequest,
} from "../../../ports/issueDraftGenerator.ts";
import type { IssueDraftGeneratorRegistry } from "../../../ports/issueDraftGeneratorRegistry.ts";
import { AiProvider } from "../../aiSettings/aiProvider.ts";
import type { AiSettings } from "../../aiSettings/aiSettings.ts";
import { GetAiSettings } from "../../aiSettings/getAiSettings.ts";
import { ExpandEventMap } from "../expandEventMap.ts";
import { EventMapCommandMapper } from "../mapper/eventMapCommand.mapper.ts";
import { InMemoryEventGraphRepository, sampleEvent } from "./inMemoryEventGraphRepository.ts";

/** テスト用の決定的な {@link IdGenerator}（`x1`, `x2`, … を順に返す）。 */
class SequentialIdGenerator implements IdGenerator {
  private count = 0;
  next(): string {
    this.count += 1;
    return `x${this.count}`;
  }
}

function genNode(titleEn: string): GeneratedCausalNode {
  return {
    title: { en: titleEn, ja: `${titleEn}（日本語）` },
    description: { en: "d", ja: "説明" },
    confidence: 64,
    label: EpistemicLabel.Fact,
    weight: 0.7,
    children: [],
    sources: [],
  };
}

function draft(): GeneratedIssueDraft {
  return {
    slug: "ignored",
    title: { en: "ignored", ja: "無視" },
    lead: { en: "", ja: "" },
    focal: {
      description: { en: "", ja: "" },
      confidence: 90,
      label: EpistemicLabel.Fact,
      sources: [],
    },
    causes: [genNode("Generated cause")],
    futures: [genNode("Generated future")],
  };
}

class FakeDraftGenerator implements IssueDraftGenerator {
  requests: IssueDraftRequest[] = [];
  constructor(private readonly value: GeneratedIssueDraft) {}
  async generate(request: IssueDraftRequest): Promise<GeneratedIssueDraft> {
    this.requests.push(request);
    return this.value;
  }
}

class FakeRegistry implements IssueDraftGeneratorRegistry {
  constructor(private readonly generator: IssueDraftGenerator) {}
  async availableProviders(): Promise<AiProvider[]> {
    return [AiProvider.Anthropic];
  }
  async find(): Promise<IssueDraftGenerator> {
    return this.generator;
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

describe("ExpandEventMap", () => {
  let graphs: InMemoryEventGraphRepository;
  let generator: FakeDraftGenerator;
  let expand: ExpandEventMap;

  beforeEach(() => {
    graphs = new InMemoryEventGraphRepository();
    graphs.events.set("focal", sampleEvent("focal", "Yen 160"));
    generator = new FakeDraftGenerator(draft());
    const c = container.createChildContainer();
    c.register(TOKENS.EVENT_GRAPH_REPOSITORY, { useValue: graphs });
    c.register(TOKENS.EVENT_MAP_COMMAND_MAPPER, { useClass: EventMapCommandMapper });
    c.register(TOKENS.ISSUE_DRAFT_GENERATOR_REGISTRY, { useValue: new FakeRegistry(generator) });
    c.register(TOKENS.AI_SETTINGS_REPOSITORY, { useValue: new FakeAiSettingsRepository() });
    c.register(TOKENS.AI_CREDENTIAL_REPOSITORY, { useValue: new FakeCredentialRepository() });
    c.register(TOKENS.GET_AI_SETTINGS, { useClass: GetAiSettings });
    c.register(TOKENS.ID_GENERATOR, { useValue: new SequentialIdGenerator() });
    expand = c.resolve(ExpandEventMap);
  });

  it("正常系: 生成した原因を下書き事象として作り、焦点へ結ぶ", async () => {
    const added = await expand.execute("focal", NodePosition.Cause, 2);

    expect(added).toBe(1);
    const created = graphs.events.get("x1");
    expect(created?.title.en).toBe("Generated cause");
    expect(created?.status).toBe(PublishStatus.Draft);
    const link = graphs.links.get("ln-x1");
    expect(link?.fromEventId).toBe("x1");
    expect(link?.toEventId).toBe("focal");
    expect(link?.weight.value).toBe(0.7);
  });

  it("正常系: 焦点の見出しを主題に、採用しない向きは 0 件で生成器へ渡す", async () => {
    await expand.execute("focal", NodePosition.Cause, 3);

    expect(generator.requests[0].topic).toBe("Yen 160");
    expect(generator.requests[0].causeCount).toBe(3);
    expect(generator.requests[0].futureCount).toBe(0);
  });

  it("正常系: 未来方向では 焦点→事象 のリンクになる", async () => {
    await expand.execute("focal", NodePosition.Future, 1);

    const link = graphs.links.get("ln-x1");
    expect(link?.fromEventId).toBe("focal");
    expect(link?.toEventId).toBe("x1");
  });

  it("正常系: 既にある事象を残したまま追記する（非破壊）", async () => {
    await expand.execute("focal", NodePosition.Cause, 1);
    await expand.execute("focal", NodePosition.Future, 1);

    expect(graphs.events.size).toBe(3);
  });

  it("異常系: 存在しない事象は拒否する", async () => {
    await expect(expand.execute("missing", NodePosition.Cause, 1)).rejects.toThrow(
      /事象が見つかりません/,
    );
  });
});
