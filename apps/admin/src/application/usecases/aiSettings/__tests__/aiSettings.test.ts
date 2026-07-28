import "reflect-metadata";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type {
  AiCredentialRepository,
  AiCredentialSummary,
} from "../../../ports/aiCredentialRepository.ts";
import type { AiSettingsRepository } from "../../../ports/aiSettingsRepository.ts";
import type { IssueDraftGenerator } from "../../../ports/issueDraftGenerator.ts";
import type { IssueDraftGeneratorRegistry } from "../../../ports/issueDraftGeneratorRegistry.ts";
import { AiEffort } from "../aiEffort.ts";
import { defaultModelFor } from "../aiModelCatalog.ts";
import { AiProvider } from "../aiProvider.ts";
import type { AiSettings } from "../aiSettings.ts";
import { AiSettingsValidationError } from "../aiSettingsValidationError.ts";
import { GetAiSettings } from "../getAiSettings.ts";
import { UpdateAiSettings } from "../updateAiSettings.ts";

/** テスト用の in-memory 設定リポジトリ。 */
class InMemoryAiSettingsRepository implements AiSettingsRepository {
  constructor(public stored: AiSettings | null = null) {}
  async load(): Promise<AiSettings | null> {
    return this.stored;
  }
  async save(settings: AiSettings): Promise<void> {
    this.stored = settings;
  }
}

/** テスト用の registry。使えるプロバイダを差し替えられる。 */
class FakeRegistry implements IssueDraftGeneratorRegistry {
  constructor(private readonly providers: AiProvider[]) {}
  async availableProviders(): Promise<AiProvider[]> {
    return this.providers;
  }
  async find(provider: AiProvider): Promise<IssueDraftGenerator | null> {
    return this.providers.includes(provider) ? ({} as IssueDraftGenerator) : null;
  }
}

/** テスト用のキー保管。登録済みキーは持たない（env 由来だけ、という状況を作る）。 */
class FakeCredentialRepository implements AiCredentialRepository {
  canStore(): boolean {
    return true;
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

describe("GetAiSettings", () => {
  let repo: InMemoryAiSettingsRepository;

  /**
   * 使えるプロバイダを指定してユースケースを解決する。
   * @param providers - 鍵が入っている想定のプロバイダ。
   * @returns 解決済みのユースケース。
   */
  function build(providers: AiProvider[]): GetAiSettings {
    const c = container.createChildContainer();
    c.register(TOKENS.AI_SETTINGS_REPOSITORY, { useValue: repo });
    c.register(TOKENS.ISSUE_DRAFT_GENERATOR_REGISTRY, { useValue: new FakeRegistry(providers) });
    c.register(TOKENS.AI_CREDENTIAL_REPOSITORY, { useValue: new FakeCredentialRepository() });
    return c.resolve(GetAiSettings);
  }

  beforeEach(() => {
    repo = new InMemoryAiSettingsRepository();
  });

  it("正常系: 保存済みが無ければ使える先頭プロバイダの既定モデルへ落とす", async () => {
    const view = await build([AiProvider.OpenAI, AiProvider.Gemini]).execute();
    expect(view.stored).toBeNull();
    expect(view.effective).toEqual({
      provider: AiProvider.OpenAI,
      model: defaultModelFor(AiProvider.OpenAI),
      effort: AiEffort.High,
    });
  });

  it("正常系: 保存済みが使えるプロバイダならそのまま採用する", async () => {
    repo.stored = {
      provider: AiProvider.Gemini,
      model: defaultModelFor(AiProvider.Gemini),
      effort: AiEffort.High,
    };
    const view = await build([AiProvider.Anthropic, AiProvider.Gemini]).execute();
    expect(view.effective).toEqual(repo.stored);
  });

  it("異常系: 鍵が外れたプロバイダが保存されていたら既定へ落とす", async () => {
    repo.stored = {
      provider: AiProvider.OpenAI,
      model: defaultModelFor(AiProvider.OpenAI),
      effort: AiEffort.High,
    };
    const view = await build([AiProvider.Anthropic]).execute();
    expect(view.stored?.provider).toBe(AiProvider.OpenAI);
    expect(view.effective?.provider).toBe(AiProvider.Anthropic);
  });

  it("異常系: 廃止されたモデルが保存されていたら既定モデルへ落とす", async () => {
    repo.stored = {
      provider: AiProvider.Anthropic,
      model: "claude-retired-1",
      effort: AiEffort.High,
    };
    const view = await build([AiProvider.Anthropic]).execute();
    expect(view.effective?.model).toBe(defaultModelFor(AiProvider.Anthropic));
  });

  it("正常系: 保存済みの思考の深さをそのまま実効設定に載せる", async () => {
    repo.stored = {
      provider: AiProvider.Anthropic,
      model: defaultModelFor(AiProvider.Anthropic),
      effort: AiEffort.XHigh,
    };
    const view = await build([AiProvider.Anthropic]).execute();
    expect(view.effective?.effort).toBe(AiEffort.XHigh);
  });

  it("異常系: 使えるプロバイダが無ければ実効設定は無い", async () => {
    const view = await build([]).execute();
    expect(view.available).toEqual([]);
    expect(view.effective).toBeNull();
  });
});

describe("UpdateAiSettings", () => {
  let repo: InMemoryAiSettingsRepository;

  /**
   * 使えるプロバイダを指定してユースケースを解決する。
   * @param providers - 鍵が入っている想定のプロバイダ。
   * @returns 解決済みのユースケース。
   */
  function build(providers: AiProvider[]): UpdateAiSettings {
    const c = container.createChildContainer();
    c.register(TOKENS.AI_SETTINGS_REPOSITORY, { useValue: repo });
    c.register(TOKENS.ISSUE_DRAFT_GENERATOR_REGISTRY, { useValue: new FakeRegistry(providers) });
    return c.resolve(UpdateAiSettings);
  }

  beforeEach(() => {
    repo = new InMemoryAiSettingsRepository();
  });

  it("正常系: 使えるプロバイダとカタログにあるモデルなら保存する", async () => {
    const settings = {
      provider: AiProvider.Gemini,
      model: defaultModelFor(AiProvider.Gemini),
      effort: AiEffort.High,
    };
    await build([AiProvider.Gemini]).execute(settings);
    expect(repo.stored).toEqual(settings);
  });

  it("異常系: 鍵が無いプロバイダは保存しない", async () => {
    const usecase = build([AiProvider.Anthropic]);
    await expect(
      usecase.execute({
        provider: AiProvider.OpenAI,
        model: defaultModelFor(AiProvider.OpenAI),
        effort: AiEffort.High,
      }),
    ).rejects.toBeInstanceOf(AiSettingsValidationError);
    expect(repo.stored).toBeNull();
  });

  it("異常系: カタログに無いモデルは保存しない", async () => {
    const usecase = build([AiProvider.Anthropic]);
    await expect(
      usecase.execute({
        provider: AiProvider.Anthropic,
        model: "claude-made-up",
        effort: AiEffort.High,
      }),
    ).rejects.toBeInstanceOf(AiSettingsValidationError);
    expect(repo.stored).toBeNull();
  });
});
