import { inject, injectable } from "tsyringe";
import type { AiCredentialRepository } from "../../application/ports/aiCredentialRepository.ts";
import type { IssueDraftGenerator } from "../../application/ports/issueDraftGenerator.ts";
import type { IssueDraftGeneratorRegistry } from "../../application/ports/issueDraftGeneratorRegistry.ts";
import { AiProvider } from "../../application/usecases/aiSettings/aiProvider.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { AiConfig } from "../config/types.ts";
import { ClaudeIssueDraftGenerator } from "./anthropic/claudeIssueDraftGenerator.ts";
import { GeminiIssueDraftGenerator } from "./gemini/geminiIssueDraftGenerator.ts";
import type { GeneratedIssueDraftMapper } from "./mapper/generatedIssueDraft.mapper.ts";
import type { OpenAiJsonSchemaMapper } from "./mapper/openAiJsonSchema.mapper.ts";
import { OpenAiIssueDraftGenerator } from "./openai/openAiIssueDraftGenerator.ts";
import { MessagesApiWebResearcher } from "./research/messagesApiWebResearcher.ts";

/** キーが変わっていなければ生成器（＝API クライアント）を使い回すためのキャッシュ 1 件。 */
interface CachedGenerator {
  apiKey: string;
  generator: IssueDraftGenerator;
}

/**
 * 使える API キーからプロバイダ別の生成器を組み立てる {@link IssueDraftGeneratorRegistry} 実装。
 *
 * キーの出どころは **DB（暗号化・設定画面から登録）が優先、無ければ env** の順。画面から登録した
 * 直後に再起動なしで使えるようにするため、解決は都度行う。ただし API クライアントの生成は
 * 高くつくので、キーが変わっていない間はキャッシュを使い回す。
 */
@injectable()
export class AiGeneratorRegistry implements IssueDraftGeneratorRegistry {
  private readonly cache = new Map<AiProvider, CachedGenerator>();

  constructor(
    @inject(TOKENS.AI_CONFIG) private readonly config: AiConfig,
    @inject(TOKENS.AI_CREDENTIAL_REPOSITORY) private readonly credentials: AiCredentialRepository,
    @inject(TOKENS.GENERATED_ISSUE_DRAFT_MAPPER)
    private readonly draftMapper: GeneratedIssueDraftMapper,
    @inject(TOKENS.OPENAI_JSON_SCHEMA_MAPPER)
    private readonly schemaMapper: OpenAiJsonSchemaMapper,
  ) {}

  /**
   * API キーが設定されていて実際に使えるプロバイダを返す。
   *
   * 平文の取り出しは行わず、要約（開封できたか）と env の有無だけで判断する（DB へは 1 回だけ問い合わせる）。
   * @returns 使えるプロバイダの配列（{@link AiProvider} の宣言順）。
   */
  async availableProviders(): Promise<AiProvider[]> {
    const stored = await this.credentials.listSummaries();
    const usable = new Set(stored.filter((s) => s.usable).map((s) => s.provider));
    return Object.values(AiProvider).filter(
      (provider) => usable.has(provider) || this.envKey(provider) !== null,
    );
  }

  /**
   * プロバイダに対応する生成器を返す。
   * @param provider - 引くプロバイダ。
   * @returns 対応する生成器。使えるキーが無ければ `null`。
   */
  async find(provider: AiProvider): Promise<IssueDraftGenerator | null> {
    const apiKey = (await this.credentials.findApiKey(provider)) ?? this.envKey(provider);
    if (!apiKey) return null;

    const cached = this.cache.get(provider);
    if (cached && cached.apiKey === apiKey) return cached.generator;

    const generator = this.build(provider, apiKey);
    this.cache.set(provider, { apiKey, generator });
    return generator;
  }

  /**
   * プロバイダに対応する生成器を組み立てる。
   * @param provider - 対象のプロバイダ。
   * @param apiKey - 使う API キー。
   * @returns 組み立てた生成器。
   */
  private build(provider: AiProvider, apiKey: string): IssueDraftGenerator {
    switch (provider) {
      case AiProvider.Anthropic:
        return new ClaudeIssueDraftGenerator(
          apiKey,
          this.draftMapper,
          new MessagesApiWebResearcher(apiKey),
        );
      case AiProvider.OpenAI:
        return new OpenAiIssueDraftGenerator(apiKey, this.draftMapper, this.schemaMapper);
      case AiProvider.Gemini:
        return new GeminiIssueDraftGenerator(apiKey, this.draftMapper);
    }
  }

  /**
   * env に置かれたフォールバックのキーを引く。
   * @param provider - 対象のプロバイダ。
   * @returns env のキー。無ければ `null`。
   */
  private envKey(provider: AiProvider): string | null {
    switch (provider) {
      case AiProvider.Anthropic:
        return this.config.anthropicApiKey;
      case AiProvider.OpenAI:
        return this.config.openAiApiKey;
      case AiProvider.Gemini:
        return this.config.geminiApiKey;
    }
  }
}
