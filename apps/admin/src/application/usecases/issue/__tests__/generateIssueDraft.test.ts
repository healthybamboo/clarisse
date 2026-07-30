import "reflect-metadata";
import { EpistemicLabel, NodePosition, PublishStatus } from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it, vi } from "vitest";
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
import type { OgImageFetcher } from "../../../ports/ogImageFetcher.ts";
import type { OutletRepository } from "../../../ports/outletRepository.ts";
import { AiEffort } from "../../aiSettings/aiEffort.ts";
import { defaultModelFor } from "../../aiSettings/aiModelCatalog.ts";
import { AiProvider } from "../../aiSettings/aiProvider.ts";
import type { AiSettings } from "../../aiSettings/aiSettings.ts";
import { GetAiSettings } from "../../aiSettings/getAiSettings.ts";
import { InMemoryNotificationSettingsRepository } from "../../notification/__tests__/inMemoryNotificationSettingsRepository.ts";
import { RecordingNotifier } from "../../notification/__tests__/recordingNotifier.ts";
import { NotificationEvent } from "../../notification/notificationEvent.ts";
import { NotifyEvent } from "../../notification/notifyEvent.ts";
import type { GenerateOpinionMapDraft } from "../../opinionMap/generateOpinionMapDraft.ts";
import { GenerateIssueDraft } from "../generateIssueDraft.ts";
import { IssueInputMapper } from "../mapper/issueInput.mapper.ts";
import { InMemoryIssueRepository } from "./inMemoryIssueRepository.ts";

/** テスト用の決定的な {@link IdGenerator}（`n1`, `n2`, … を順に返す）。 */
class SequentialIdGenerator implements IdGenerator {
  private count = 0;
  next(): string {
    this.count += 1;
    return `n${this.count}`;
  }
}

/** テスト用の {@link IssueDraftGenerator} fake。渡した下書きをそのまま返す。 */
class FakeDraftGenerator implements IssueDraftGenerator {
  requests: IssueDraftRequest[] = [];
  constructor(private readonly draft: GeneratedIssueDraft) {}
  async generate(request: IssueDraftRequest): Promise<GeneratedIssueDraft> {
    this.requests.push(request);
    return this.draft;
  }
}

/** テスト用の registry。Anthropic だけが使える状態を模す。 */
class FakeRegistry implements IssueDraftGeneratorRegistry {
  constructor(private readonly generator: IssueDraftGenerator) {}
  async availableProviders(): Promise<AiProvider[]> {
    return [AiProvider.Anthropic];
  }
  async find(): Promise<IssueDraftGenerator> {
    return this.generator;
  }
}

/** テスト用のキー保管 fake。DB には何も登録されていない状況（env 由来だけ）を作る。 */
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

/** テスト用の設定リポジトリ fake。保存済み設定なし＝既定へフォールバックする。 */
class FakeAiSettingsRepository implements AiSettingsRepository {
  constructor(private readonly stored: AiSettings | null = null) {}
  async load(): Promise<AiSettings | null> {
    return this.stored;
  }
  async save(): Promise<void> {}
}

/** テスト用の媒体リポジトリ fake（クレジットに出す媒体名の解決に使う）。 */
class FakeOutletRepository {
  readonly store = new Map<string, { id: string; name: { en: string; ja: string } }>();
  async findById(id: string) {
    return this.store.get(id) ?? null;
  }
  async findAll() {
    return [...this.store.values()];
  }
  async save() {}
  async delete() {}
}

/**
 * テスト用の og:image 取得 fake。URL → 画像 URL の対応を差し替えられる。
 */
class FakeOgImageFetcher implements OgImageFetcher {
  readonly requested: string[] = [];
  images = new Map<string, string>();
  async fetch(articleUrl: string): Promise<string | null> {
    this.requested.push(articleUrl);
    return this.images.get(articleUrl) ?? null;
  }
}

/**
 * テスト用の意見マップ生成 fake。
 *
 * 呼ばれた条件（対象 issue と通知の有無）を記録し、`outcome` を差し替えれば失敗も再現できる。
 */
class FakeOpinionMapGenerator {
  calls: { topicId: string; notify: boolean }[] = [];
  outcome: { matched: number } | Error = { matched: 2 };
  /** 生成できたことにする立場（記事画像の選定に使われる）。 */
  stances: { sourceUrl: string; positionValue: { value: number }; outletId?: string }[] = [];
  async execute(
    command: { topicId: string },
    options?: { notify?: boolean },
  ): Promise<{
    opinionMap: {
      stances: readonly {
        sourceUrl: string;
        positionValue: { value: number };
        outletId?: string;
      }[];
    };
    diagnostics: { proposed: number; matched: number };
  }> {
    this.calls.push({ topicId: command.topicId, notify: options?.notify !== false });
    if (this.outcome instanceof Error) throw this.outcome;
    const matched = this.outcome.matched;
    return { opinionMap: { stances: this.stances }, diagnostics: { proposed: matched, matched } };
  }
}

function node(
  titleEn: string,
  children: GeneratedCausalNode[] = [],
  sources: GeneratedCausalNode["sources"] = [],
): GeneratedCausalNode {
  return {
    title: { en: titleEn, ja: `${titleEn}（日本語）` },
    description: { en: "d", ja: "説明" },
    confidence: 70,
    label: EpistemicLabel.Fact,
    weight: 0.8,
    sources,
    children,
  };
}

function draft(overrides: Partial<GeneratedIssueDraft> = {}): GeneratedIssueDraft {
  return {
    slug: "yen-breaks-160",
    title: { en: "Yen breaks 160", ja: "円、1ドル160円突破" },
    lead: { en: "lead", ja: "リード" },
    focal: {
      description: { en: "focal", ja: "焦点" },
      confidence: 95,
      label: EpistemicLabel.Fact,
      sources: [],
    },
    causes: [node("Rate gap")],
    futures: [node("Import prices")],
    ...overrides,
  };
}

function command() {
  return {
    id: "i1",
    categoryId: "c1",
    topic: "円が160円を突破",
    context: null,
    causeCount: 1,
    futureCount: 1,
  };
}

describe("GenerateIssueDraft", () => {
  let repo: InMemoryIssueRepository;
  let notificationSettings: InMemoryNotificationSettingsRepository;
  let notifier: RecordingNotifier;
  let opinionMaps: FakeOpinionMapGenerator;
  let ogImages: FakeOgImageFetcher;
  let outlets: FakeOutletRepository;

  /**
   * 指定の下書きを返す fake を挿してユースケースを解決する。
   * @param generated - fake が返す下書き。
   * @returns 解決済みのユースケース。
   */
  function build(generated: GeneratedIssueDraft): GenerateIssueDraft {
    return buildWith(new FakeDraftGenerator(generated));
  }

  /**
   * 指定の生成器 fake を挿してユースケースを解決する。
   * @param generator - 使う生成器 fake。
   * @returns 解決済みのユースケース。
   */
  function buildWith(generator: FakeDraftGenerator): GenerateIssueDraft {
    const c = container.createChildContainer();
    c.register(TOKENS.ISSUE_REPOSITORY, { useValue: repo });
    c.register(TOKENS.ISSUE_INPUT_MAPPER, { useClass: IssueInputMapper });
    c.register(TOKENS.ISSUE_DRAFT_GENERATOR_REGISTRY, { useValue: new FakeRegistry(generator) });
    c.register(TOKENS.AI_SETTINGS_REPOSITORY, { useValue: new FakeAiSettingsRepository() });
    c.register(TOKENS.AI_CREDENTIAL_REPOSITORY, { useValue: new FakeCredentialRepository() });
    c.register(TOKENS.GET_AI_SETTINGS, { useClass: GetAiSettings });
    c.register(TOKENS.ID_GENERATOR, { useValue: new SequentialIdGenerator() });
    c.register(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY, { useValue: notificationSettings });
    c.register(TOKENS.NOTIFIER, { useValue: notifier });
    c.register(TOKENS.NOTIFY_EVENT, { useClass: NotifyEvent });
    c.register(TOKENS.GENERATE_OPINION_MAP_DRAFT, {
      useValue: opinionMaps as unknown as GenerateOpinionMapDraft,
    });
    c.register(TOKENS.OG_IMAGE_FETCHER, { useValue: ogImages });
    c.register(TOKENS.OUTLET_REPOSITORY, {
      useValue: outlets as unknown as OutletRepository,
    });
    return c.resolve(GenerateIssueDraft);
  }

  beforeEach(() => {
    repo = new InMemoryIssueRepository();
    notificationSettings = new InMemoryNotificationSettingsRepository();
    notifier = new RecordingNotifier();
    opinionMaps = new FakeOpinionMapGenerator();
    ogImages = new FakeOgImageFetcher();
    outlets = new FakeOutletRepository();
  });

  it("正常系: 焦点 1 つ・原因・未来を持つ妥当な下書きを保存する", async () => {
    const { issue } = await build(draft()).execute(command());
    expect(issue.isValid()).toBe(true);
    expect(issue.status).toBe(PublishStatus.Draft);
    expect(issue.publishedAt).toBeNull();
    expect(issue.causalMap.nodes.map((n) => n.position)).toEqual([
      NodePosition.Focal,
      NodePosition.Cause,
      NodePosition.Future,
    ]);
    expect(repo.store.size).toBe(1);
  });

  it("正常系: 最上位ノードを焦点にぶら下げ、因果の向きどおりにエッジを張る", async () => {
    const { issue } = await build(draft()).execute(command());
    const focal = issue.causalMap.nodes.find((n) => n.position === NodePosition.Focal);
    const cause = issue.causalMap.nodes.find((n) => n.position === NodePosition.Cause);
    const future = issue.causalMap.nodes.find((n) => n.position === NodePosition.Future);
    expect(cause?.parentId).toBe(focal?.id);
    expect(future?.parentId).toBe(focal?.id);
    // 原因 → 注目 → 未来 の向き。
    expect(issue.causalMap.edges).toContainEqual(
      expect.objectContaining({ fromNodeId: cause?.id, toNodeId: focal?.id }),
    );
    expect(issue.causalMap.edges).toContainEqual(
      expect.objectContaining({ fromNodeId: focal?.id, toNodeId: future?.id }),
    );
  });

  it("正常系: 生成された出典をノードへ引き継ぐ", async () => {
    const source = {
      outlet: "Reuters",
      title: "Yen 160",
      url: "https://reuters.com/a",
      note: { en: "It crossed 160.", ja: "160円を超えた。" },
    };
    const { issue } = await build(draft({ causes: [node("Rate gap", [], [source])] })).execute(
      command(),
    );
    const cause = issue.causalMap.nodes.find((n) => n.title.en === "Rate gap");
    expect(cause?.sources).toHaveLength(1);
    expect(cause?.sources[0].outlet).toBe("Reuters");
    expect(cause?.sources[0].note.ja).toBe("160円を超えた。");
    expect(issue.isValid()).toBe(true);
  });

  it("正常系: 1 段の子ノードを親にぶら下げる", async () => {
    const { issue } = await build(
      draft({ causes: [node("Rate gap", [node("US rates")])] }),
    ).execute(command());
    const parent = issue.causalMap.nodes.find((n) => n.title.en === "Rate gap");
    const child = issue.causalMap.nodes.find((n) => n.title.en === "US rates");
    expect(child?.parentId).toBe(parent?.id);
    expect(child?.position).toBe(NodePosition.Cause);
    expect(issue.isValid()).toBe(true);
  });

  it("正常系: 生成条件と設定のモデルをポートへ渡す", async () => {
    const generator = new FakeDraftGenerator(draft());
    await buildWith(generator).execute({ ...command(), context: "背景あり", causeCount: 4 });
    expect(generator.requests[0]).toEqual({
      // 保存済み設定が無いので、使えるプロバイダの既定モデルと既定の思考の深さへ落ちる。
      model: defaultModelFor(AiProvider.Anthropic),
      effort: AiEffort.High,
      topic: "円が160円を突破",
      context: "背景あり",
      causeCount: 4,
      futureCount: 1,
    });
  });

  it("正常系: slug が既存と衝突したら連番を付ける", async () => {
    await build(draft()).execute(command());
    const { issue: second } = await build(draft()).execute({ ...command(), id: "i2" });
    expect(second.slug.value).toBe("yen-breaks-160-2");
  });

  it("正常系: 許可形でない slug を整形する", async () => {
    const { issue } = await build(draft({ slug: "Yen Breaks 160!" })).execute(command());
    expect(issue.slug.value).toBe("yen-breaks-160");
  });

  it("異常系: 英語見出しが空の生成物は保存しない", async () => {
    const usecase = build(draft({ title: { en: "", ja: "円" } }));
    await expect(usecase.execute(command())).rejects.toThrow();
    expect(repo.store.size).toBe(0);
  });

  it("正常系: 生成が終わったら「AI 生成完了」を通知する", async () => {
    notificationSettings.webhookUrl = "https://chat.googleapis.com/v1/spaces/A/messages?key=k";
    notificationSettings.events = [NotificationEvent.AiGenerationCompleted];
    await build(draft()).execute(command());
    expect(notifier.sent).toHaveLength(1);
    expect(notifier.sent[0].text).toContain("円、1ドル160円突破");
  });

  it("正常系: 通知が未設定でも生成は成功する（通知は本処理を壊さない）", async () => {
    const { issue } = await build(draft()).execute(command());
    expect(repo.store.size).toBe(1);
    expect(issue.isValid()).toBe(true);
    expect(notifier.sent).toEqual([]);
  });

  it("正常系: 通知の送信に失敗しても生成結果は捨てない", async () => {
    // 失敗は NotifyEvent が console.warn に落とすので、テスト出力を汚さないよう黙らせる。
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    notificationSettings.webhookUrl = "https://chat.googleapis.com/v1/spaces/A/messages?key=k";
    notifier = new RecordingNotifier(new Error("Google Chat が 500 を返しました"));
    const { issue } = await build(draft()).execute(command());
    expect(repo.store.size).toBe(1);
    expect(issue.isValid()).toBe(true);
    warn.mockRestore();
  });

  it("正常系: 保存した issue を対象に意見マップまで作る（issue と 1 対 1）", async () => {
    const { issue } = await build(draft()).execute(command());

    expect(opinionMaps.calls).toHaveLength(1);
    expect(opinionMaps.calls[0].topicId).toBe(issue.id);
  });

  it("正常系: 意見マップ側の通知は抑止し、issue の 1 通に立場数をまとめる", async () => {
    // 1 記事につき「下書き」「意見マップ」で 2 通届くと、定期生成では通知が溢れる。
    opinionMaps.outcome = { matched: 4 };
    notificationSettings.webhookUrl = "https://chat.googleapis.com/v1/spaces/A/messages?key=k";
    notificationSettings.events = [NotificationEvent.AiGenerationCompleted];

    await build(draft()).execute(command());

    expect(opinionMaps.calls[0].notify).toBe(false);
    expect(notifier.sent).toHaveLength(1);
    expect(notifier.sent[0].text).toContain("意見マップ: 立場 4 件");
  });

  it("異常系: 意見マップを作れなくても issue は残し、理由を結果に載せる", async () => {
    opinionMaps.outcome = new Error("Anthropic のキーが未設定です");

    const { issue, opinion } = await build(draft()).execute(command());

    expect(await repo.findById(issue.id)).not.toBeNull(); // issue は捨てない
    expect(opinion.generated).toBe(false);
    expect(opinion.rateLimited).toBe(false);
    expect(opinion.error).toContain("Anthropic のキーが未設定です");
  });

  it("異常系: 意見マップがレート上限なら rateLimited として区別する", async () => {
    // 呼び出し元（まとめ生成）が「残りに着手しても弾かれるだけ」と判断できるようにする。
    opinionMaps.outcome = new Error("429 Too Many Requests");

    const { opinion } = await build(draft()).execute(command());

    expect(opinion.rateLimited).toBe(true);
  });

  it("正常系: notify を false にすると完了通知を出さない", async () => {
    notificationSettings.webhookUrl = "https://chat.googleapis.com/v1/spaces/A/messages?key=k";
    notificationSettings.events = [NotificationEvent.AiGenerationCompleted];

    await build(draft()).execute(command(), { notify: false });

    expect(notifier.sent).toHaveLength(0);
  });

  it("正常系: ノードごとに先頭の出典だけ og:image を取りにいく", () => {
    // 画面が出すのは 1 枚。全出典を引くと 1 記事で数十回の外部取得になり、生成が遅くなるだけ。
    const first = {
      outlet: "Reuters",
      title: "A",
      url: "https://reuters.com/a",
      note: { en: "n", ja: "メモ" },
    };
    const second = { ...first, url: "https://reuters.com/b" };
    return build(draft({ causes: [node("Rate gap", [], [first, second])] }))
      .execute(command())
      .then(() => {
        expect(ogImages.requested).toContain("https://reuters.com/a");
        expect(ogImages.requested).not.toContain("https://reuters.com/b");
      });
  });

  it("正常系: 取れた og:image を出典に載せる", async () => {
    const source = {
      outlet: "Reuters",
      title: "A",
      url: "https://reuters.com/a",
      note: { en: "n", ja: "メモ" },
    };
    ogImages.images.set("https://reuters.com/a", "https://cdn.reuters.com/a.jpg");

    const { issue } = await build(draft({ causes: [node("Rate gap", [], [source])] })).execute(
      command(),
    );

    const cause = issue.causalMap.nodes.find((n) => n.title.en === "Rate gap");
    expect(cause?.sources[0].imageUrl).toBe("https://cdn.reuters.com/a.jpg");
  });

  it("正常系: 中心に最も近い立場の記事画像を記事の画像にする", async () => {
    // 偏った立場の画像を看板にすると、記事そのものが偏って見えてしまう。
    opinionMaps.stances = [
      { sourceUrl: "https://left.example/a", positionValue: { value: -0.9 }, outletId: "o1" },
      { sourceUrl: "https://center.example/a", positionValue: { value: 0.1 }, outletId: "o1" },
      { sourceUrl: "https://right.example/a", positionValue: { value: 0.8 }, outletId: "o1" },
    ];
    outlets.store.set("o1", { id: "o1", name: { en: "Reuters", ja: "ロイター" } });
    ogImages.images.set("https://center.example/a", "https://cdn.example/center.jpg");
    ogImages.images.set("https://left.example/a", "https://cdn.example/left.jpg");

    const { issue } = await build(draft()).execute(command());

    expect(issue.heroImageUrl).toBe("https://cdn.example/center.jpg");
  });

  it("正常系: 中心に近い記事から画像を取れなければ次に近い記事へ回す", async () => {
    opinionMaps.stances = [
      { sourceUrl: "https://center.example/a", positionValue: { value: 0.1 }, outletId: "o1" },
      { sourceUrl: "https://left.example/a", positionValue: { value: -0.4 }, outletId: "o1" },
    ];
    outlets.store.set("o1", { id: "o1", name: { en: "Reuters", ja: "ロイター" } });
    ogImages.images.set("https://left.example/a", "https://cdn.example/left.jpg");

    const { issue } = await build(draft()).execute(command());

    expect(issue.heroImageUrl).toBe("https://cdn.example/left.jpg");
  });

  it("正常系: どの記事からも画像を取れなければ記事の画像は空のままにする", async () => {
    opinionMaps.stances = [
      { sourceUrl: "https://center.example/a", positionValue: { value: 0.1 }, outletId: "o1" },
    ];
    outlets.store.set("o1", { id: "o1", name: { en: "Reuters", ja: "ロイター" } });

    const { issue } = await build(draft()).execute(command());

    expect(issue.heroImageUrl).toBeNull();
  });

  it("正常系: 借りた画像には出所（媒体名と記事 URL）を必ず添える", () => {
    // 誰の画像かを示さずに他社の画像を載せるわけにはいかない。
    opinionMaps.stances = [
      { sourceUrl: "https://center.example/a", positionValue: { value: 0.1 }, outletId: "o1" },
    ];
    ogImages.images.set("https://center.example/a", "https://cdn.example/center.jpg");
    outlets.store.set("o1", { id: "o1", name: { en: "Reuters", ja: "ロイター" } });

    return build(draft())
      .execute(command())
      .then(({ issue }) => {
        expect(issue.heroImageUrl).toBe("https://cdn.example/center.jpg");
        expect(issue.heroImageCredit?.outlet).toBe("ロイター");
        expect(issue.heroImageCredit?.url).toBe("https://center.example/a");
      });
  });

  it("正常系: 媒体名が引けない立場の画像は使わない（出所不明の画像を載せない）", async () => {
    opinionMaps.stances = [
      {
        sourceUrl: "https://unknown.example/a",
        positionValue: { value: 0.1 },
        outletId: "missing",
      },
    ];
    ogImages.images.set("https://unknown.example/a", "https://cdn.example/unknown.jpg");

    const { issue } = await build(draft()).execute(command());

    expect(issue.heroImageUrl).toBeNull();
    expect(issue.heroImageCredit).toBeNull();
  });
});
