import { inject, injectable } from "tsyringe";
import type { AiCredentialRepository } from "../../application/ports/aiCredentialRepository.ts";
import type { ArticleReviewer } from "../../application/ports/articleReviewer.ts";
import type { ArticleReviewerRegistry } from "../../application/ports/articleReviewerRegistry.ts";
import { AiProvider } from "../../application/usecases/aiSettings/aiProvider.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { AiConfig } from "../config/types.ts";
import { ClaudeArticleReviewer } from "./anthropic/claudeArticleReviewer.ts";

/** キーが変わっていなければ採点器（＝API クライアント）を使い回すためのキャッシュ 1 件。 */
interface CachedReviewer {
  apiKey: string;
  reviewer: ArticleReviewer;
}

/**
 * Anthropic のキーから採点器を組み立てる {@link ArticleReviewerRegistry} 実装。
 *
 * キーの出どころは **DB（暗号化・設定画面から登録）が優先、無ければ env** の順。画面から登録した
 * 直後に再起動なしで使えるよう解決は都度行い、クライアント生成は高くつくのでキーが変わらない間は
 * 使い回す（他の registry と同じ流儀）。
 *
 * **キーが無ければ `null` を返す**。審査は機械チェックだけでも成立するので、採点できないことを
 * 理由に自動運用を止めない。
 */
@injectable()
export class AiArticleReviewerRegistry implements ArticleReviewerRegistry {
  private cache: CachedReviewer | null = null;

  constructor(
    @inject(TOKENS.AI_CONFIG) private readonly config: AiConfig,
    @inject(TOKENS.AI_CREDENTIAL_REPOSITORY) private readonly credentials: AiCredentialRepository,
  ) {}

  /**
   * 使える Anthropic キーがあれば採点器を返す。
   * @returns 採点器。Anthropic のキーが無ければ `null`。
   */
  async find(): Promise<ArticleReviewer | null> {
    const apiKey =
      (await this.credentials.findApiKey(AiProvider.Anthropic)) ?? this.config.anthropicApiKey;
    if (!apiKey) return null;
    if (this.cache?.apiKey === apiKey) return this.cache.reviewer;
    const reviewer = new ClaudeArticleReviewer(apiKey);
    this.cache = { apiKey, reviewer };
    return reviewer;
  }
}
