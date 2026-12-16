import { inject, injectable } from "tsyringe";
import type { AiCredentialRepository } from "../../application/ports/aiCredentialRepository.ts";
import type { OpinionMapDraftGenerator } from "../../application/ports/opinionMapDraftGenerator.ts";
import type { OpinionMapDraftGeneratorRegistry } from "../../application/ports/opinionMapDraftGeneratorRegistry.ts";
import { AiProvider } from "../../application/usecases/aiSettings/aiProvider.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { AiConfig } from "../config/types.ts";
import { ClaudeOpinionMapDraftGenerator } from "./anthropic/claudeOpinionMapDraftGenerator.ts";
import type { GeneratedOpinionMapDraftMapper } from "./mapper/generatedOpinionMapDraft.mapper.ts";
import { MessagesApiWebResearcher } from "./research/messagesApiWebResearcher.ts";

/** キーが変わっていなければ生成器（＝API クライアント）を使い回すためのキャッシュ 1 件。 */
interface CachedGenerator {
  apiKey: string;
  generator: OpinionMapDraftGenerator;
}

/**
 * Anthropic のキーから意見マップ生成器を組み立てる {@link OpinionMapDraftGeneratorRegistry} 実装。
 *
 * 意見マップ生成は web 検索の要るディープリサーチなので Anthropic 専用。キーの出どころは
 * **DB（暗号化・設定画面から登録）が優先、無ければ env** の順。画面から登録した直後に再起動なしで
 * 使えるようにするため解決は都度行うが、API クライアントの生成は高くつくので、キーが変わって
 * いない間はキャッシュを使い回す。
 */
@injectable()
export class AiOpinionMapGeneratorRegistry implements OpinionMapDraftGeneratorRegistry {
  private cache: CachedGenerator | null = null;

  constructor(
    @inject(TOKENS.AI_CONFIG) private readonly config: AiConfig,
    @inject(TOKENS.AI_CREDENTIAL_REPOSITORY) private readonly credentials: AiCredentialRepository,
    @inject(TOKENS.GENERATED_OPINION_MAP_DRAFT_MAPPER)
    private readonly mapper: GeneratedOpinionMapDraftMapper,
  ) {}

  /**
   * 使える Anthropic キーがあれば意見マップ生成器を返す。
   *
   * DB（設定画面から登録・暗号化）を優先し、無ければ env のフォールバックを使う。
   * @returns 生成器。Anthropic のキーが無ければ `null`。
   */
  async find(): Promise<OpinionMapDraftGenerator | null> {
    const apiKey =
      (await this.credentials.findApiKey(AiProvider.Anthropic)) ?? this.config.anthropicApiKey;
    if (!apiKey) return null;

    if (this.cache && this.cache.apiKey === apiKey) return this.cache.generator;

    const generator = new ClaudeOpinionMapDraftGenerator(
      apiKey,
      this.mapper,
      new MessagesApiWebResearcher(apiKey),
    );
    this.cache = { apiKey, generator };
    return generator;
  }
}
