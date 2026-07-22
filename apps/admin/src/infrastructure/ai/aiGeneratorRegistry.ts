import { inject, injectable } from "tsyringe";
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

/**
 * 鍵が設定されているプロバイダぶんだけ生成器を組み立てる {@link IssueDraftGeneratorRegistry} 実装。
 *
 * 「どのプロバイダが使えるか」を決めるのは鍵の有無だけなので、判断をここ 1 箇所に閉じる。
 * 生成器は起動時に 1 度だけ組み立てて使い回す（毎リクエストで API クライアントを作らない）。
 */
@injectable()
export class AiGeneratorRegistry implements IssueDraftGeneratorRegistry {
  private readonly generators: ReadonlyMap<AiProvider, IssueDraftGenerator>;

  constructor(
    @inject(TOKENS.AI_CONFIG) config: AiConfig,
    @inject(TOKENS.GENERATED_ISSUE_DRAFT_MAPPER) draftMapper: GeneratedIssueDraftMapper,
    @inject(TOKENS.OPENAI_JSON_SCHEMA_MAPPER) schemaMapper: OpenAiJsonSchemaMapper,
  ) {
    const generators = new Map<AiProvider, IssueDraftGenerator>();
    if (config.anthropicApiKey) {
      generators.set(
        AiProvider.Anthropic,
        new ClaudeIssueDraftGenerator(config.anthropicApiKey, draftMapper),
      );
    }
    if (config.openAiApiKey) {
      generators.set(
        AiProvider.OpenAI,
        new OpenAiIssueDraftGenerator(config.openAiApiKey, draftMapper, schemaMapper),
      );
    }
    if (config.geminiApiKey) {
      generators.set(
        AiProvider.Gemini,
        new GeminiIssueDraftGenerator(config.geminiApiKey, draftMapper),
      );
    }
    this.generators = generators;
  }

  /**
   * API キーが設定されていて実際に使えるプロバイダを返す。
   * @returns 使えるプロバイダの配列（{@link AiProvider} の宣言順）。
   */
  availableProviders(): AiProvider[] {
    return Object.values(AiProvider).filter((provider) => this.generators.has(provider));
  }

  /**
   * プロバイダに対応する生成器を返す。
   * @param provider - 引くプロバイダ。
   * @returns 対応する生成器。鍵が無ければ `null`。
   */
  find(provider: AiProvider): IssueDraftGenerator | null {
    return this.generators.get(provider) ?? null;
  }
}
