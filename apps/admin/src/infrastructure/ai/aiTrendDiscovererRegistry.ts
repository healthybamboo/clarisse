import { inject, injectable } from "tsyringe";
import type { AiCredentialRepository } from "../../application/ports/aiCredentialRepository.ts";
import type { TrendDiscoverer } from "../../application/ports/trendDiscoverer.ts";
import type { TrendDiscovererRegistry } from "../../application/ports/trendDiscovererRegistry.ts";
import { AiProvider } from "../../application/usecases/aiSettings/aiProvider.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { AiConfig } from "../config/types.ts";
import { ClaudeTrendDiscoverer } from "./anthropic/claudeTrendDiscoverer.ts";
import type { OpenAiJsonSchemaMapper } from "./mapper/openAiJsonSchema.mapper.ts";
import { OpenAiTrendDiscoverer } from "./openai/openAiTrendDiscoverer.ts";
import { createWebResearcher } from "./research/webResearcherFactory.ts";

/** キーが変わっていなければ発見器（＝API クライアント）を使い回すためのキャッシュ 1 件。 */
interface Cached {
  apiKey: string;
  discoverer: TrendDiscoverer;
}

/**
 * プロバイダの鍵からトレンド発見器を組み立てる {@link TrendDiscovererRegistry} 実装。
 *
 * 「今のトレンド」はライブ Web 検索が要る。web_search を持つ **Anthropic / OpenAI** に対応する
 * （Gemini は未対応で `null`。後続で google_search grounding を実装）。鍵は DB（暗号化・設定画面）
 * 優先、無ければ env の順。キーの生成は高いのでプロバイダ別にキャッシュする。
 */
@injectable()
export class AiTrendDiscovererRegistry implements TrendDiscovererRegistry {
  private readonly cache = new Map<AiProvider, Cached>();

  constructor(
    @inject(TOKENS.AI_CONFIG) private readonly config: AiConfig,
    @inject(TOKENS.AI_CREDENTIAL_REPOSITORY) private readonly credentials: AiCredentialRepository,
    @inject(TOKENS.OPENAI_JSON_SCHEMA_MAPPER) private readonly schemaMapper: OpenAiJsonSchemaMapper,
  ) {}

  /**
   * プロバイダに対応するトレンド発見器を返す。
   * @param provider - 引くプロバイダ。
   * @returns 対応する {@link TrendDiscoverer}。鍵が無い・未対応なら `null`。
   */
  async find(provider: AiProvider): Promise<TrendDiscoverer | null> {
    const apiKey = (await this.credentials.findApiKey(provider)) ?? this.envKey(provider);
    if (!apiKey) return null;
    const cached = this.cache.get(provider);
    if (cached && cached.apiKey === apiKey) return cached.discoverer;
    const discoverer = this.build(provider, apiKey);
    if (!discoverer) return null;
    this.cache.set(provider, { apiKey, discoverer });
    return discoverer;
  }

  /**
   * プロバイダに対応する発見器を組み立てる（Web 検索に未対応なら `null`）。
   * @param provider - 対象のプロバイダ。
   * @param apiKey - 使う API キー。
   * @returns 組み立てた発見器。未対応なら `null`。
   */
  private build(provider: AiProvider, apiKey: string): TrendDiscoverer | null {
    switch (provider) {
      case AiProvider.Anthropic:
        // Phase A の検索経路は資格情報で決まる（サブスク OAuth は Agent SDK、従量課金キーは
        // Messages API のサーバツール）。イシュー生成・意見マップ生成と同じ振り分けに揃える。
        return new ClaudeTrendDiscoverer(apiKey, createWebResearcher(apiKey));
      case AiProvider.OpenAI:
        return new OpenAiTrendDiscoverer(apiKey, this.schemaMapper);
      case AiProvider.Gemini:
        return null;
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
