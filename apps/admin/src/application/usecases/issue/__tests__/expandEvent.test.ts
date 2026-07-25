import "reflect-metadata";
import { EpistemicLabel, type Issue, NodePosition, PublishStatus } from "@clarisse/domain";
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
import { CreateIssueDraft } from "../createIssueDraft.ts";
import { ExpandEvent } from "../expandEvent.ts";
import type { IssueMetaCommand } from "../issueMetaCommand.ts";
import { IssueCommandMapper } from "../mapper/issueCommand.mapper.ts";
import { IssueDraftMapper } from "../mapper/issueDraft.mapper.ts";
import { IssueInputMapper } from "../mapper/issueInput.mapper.ts";
import { InMemoryIssueRepository } from "./inMemoryIssueRepository.ts";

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

/** 渡した下書きを返し、受け取ったリクエストを記録する {@link IssueDraftGenerator} fake。 */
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

describe("ExpandEvent", () => {
  let repo: InMemoryIssueRepository;
  let generator: FakeDraftGenerator;
  let createDraft: CreateIssueDraft;
  let expand: ExpandEvent;

  /** 焦点ノード 1 つ（英語見出し "Yen 160"）の下書きを作る。 */
  const seed = (): Promise<Issue> => createDraft.execute(meta(), "focal");

  beforeEach(() => {
    repo = new InMemoryIssueRepository();
    generator = new FakeDraftGenerator(draft());
    const c = container.createChildContainer();
    c.register(TOKENS.ISSUE_REPOSITORY, { useValue: repo });
    c.register(TOKENS.ISSUE_INPUT_MAPPER, { useClass: IssueInputMapper });
    c.register(TOKENS.ISSUE_COMMAND_MAPPER, { useClass: IssueCommandMapper });
    c.register(TOKENS.ISSUE_DRAFT_MAPPER, { useClass: IssueDraftMapper });
    c.register(TOKENS.ISSUE_DRAFT_GENERATOR_REGISTRY, { useValue: new FakeRegistry(generator) });
    c.register(TOKENS.AI_SETTINGS_REPOSITORY, { useValue: new FakeAiSettingsRepository() });
    c.register(TOKENS.AI_CREDENTIAL_REPOSITORY, { useValue: new FakeCredentialRepository() });
    c.register(TOKENS.GET_AI_SETTINGS, { useClass: GetAiSettings });
    c.register(TOKENS.ID_GENERATOR, { useValue: new SequentialIdGenerator() });
    createDraft = c.resolve(CreateIssueDraft);
    expand = c.resolve(ExpandEvent);
  });

  it("正常系: 焦点を起点に原因を生成して焦点直下にぶら下げる", async () => {
    await seed();
    const issue = await expand.execute("i1", NodePosition.Cause, 2);

    const focal = issue.causalMap.nodes.find((n) => n.position === NodePosition.Focal);
    const cause = issue.causalMap.nodes.find((n) => n.position === NodePosition.Cause);
    expect(focal).toBeDefined();
    expect(cause?.title).toEqual({ en: "Generated cause", ja: "Generated cause（日本語）" });
    expect(cause?.parentId).toBe(focal?.id);
    // 生成物→焦点へ向かうエッジが張られる。
    expect(
      issue.causalMap.edges.some((e) => e.toNodeId === focal?.id && e.fromNodeId === cause?.id),
    ).toBe(true);
    expect(issue.isValid()).toBe(true);
  });

  it("正常系: 焦点の見出しを主題に、採用しない向きは 0 件で生成器へ渡す", async () => {
    await seed();
    await expand.execute("i1", NodePosition.Cause, 3);
    const req = generator.requests[0];
    expect(req.topic).toBe("Yen 160");
    expect(req.causeCount).toBe(3);
    expect(req.futureCount).toBe(0);
  });

  it("正常系: 未来方向では未来ノードだけを足し、原因は増やさない", async () => {
    await seed();
    const issue = await expand.execute("i1", NodePosition.Future, 2);
    expect(issue.causalMap.nodes.some((n) => n.position === NodePosition.Future)).toBe(true);
    expect(issue.causalMap.nodes.some((n) => n.position === NodePosition.Cause)).toBe(false);
  });

  it("正常系: 既存ノードを残したまま追記する（非破壊）", async () => {
    await seed();
    await expand.execute("i1", NodePosition.Cause, 1);
    const issue = await expand.execute("i1", NodePosition.Future, 1);
    const positions = issue.causalMap.nodes.map((n) => n.position).sort();
    expect(positions).toEqual([NodePosition.Cause, NodePosition.Focal, NodePosition.Future].sort());
  });

  it("異常系: 存在しないイシューは拒否する", async () => {
    await expect(expand.execute("missing", NodePosition.Cause, 1)).rejects.toThrow(
      /イシューが見つかりません/,
    );
  });
});
