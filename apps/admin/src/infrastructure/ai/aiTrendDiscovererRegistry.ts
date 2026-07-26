import { inject, injectable } from "tsyringe";
import type { AiCredentialRepository } from "../../application/ports/aiCredentialRepository.ts";
import type { TrendDiscoverer } from "../../application/ports/trendDiscoverer.ts";
import type { TrendDiscovererRegistry } from "../../application/ports/trendDiscovererRegistry.ts";
import { AiProvider } from "../../application/usecases/aiSettings/aiProvider.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { AiConfig } from "../config/types.ts";
import { ClaudeTrendDiscoverer } from "./anthropic/claudeTrendDiscoverer.ts";

/** キーが変わっていなければ発見器（＝API クライアント）を使い回すためのキャッシュ 1 件。 */
interface Cached {
  apiKey: string;
  discoverer: TrendDiscoverer;
}

/**
 * トレンド発見器を組み立てる {@link TrendDiscovererRegistry} 実装。
 *
 * 「今のトレンド」はライブ Web 検索が要る。ここでは web_search を持つ **Anthropic** の鍵で
 * {@link ClaudeTrendDiscoverer} を組み立てる（生成本体のプロバイダ設定とは独立。OpenAI/Gemini への
 * 拡張は後続）。鍵は DB（暗号化・設定画面）優先、無ければ env の順。キーの生成は高いのでキャッシュする。
 */
@injectable()
export class AiTrendDiscovererRegistry implements TrendDiscovererRegistry {
  private cache: Cached | null = null;

  constructor(
    @inject(TOKENS.AI_CONFIG) private readonly config: AiConfig,
    @inject(TOKENS.AI_CREDENTIAL_REPOSITORY) private readonly credentials: AiCredentialRepository,
  ) {}

  /**
   * Anthropic の鍵があればトレンド発見器を返す。
   * @returns 使える {@link TrendDiscoverer}。鍵が無ければ `null`。
   */
  async find(): Promise<TrendDiscoverer | null> {
    const apiKey =
      (await this.credentials.findApiKey(AiProvider.Anthropic)) ?? this.config.anthropicApiKey;
    if (!apiKey) return null;
    if (this.cache && this.cache.apiKey === apiKey) return this.cache.discoverer;
    const discoverer = new ClaudeTrendDiscoverer(apiKey);
    this.cache = { apiKey, discoverer };
    return discoverer;
  }
}
