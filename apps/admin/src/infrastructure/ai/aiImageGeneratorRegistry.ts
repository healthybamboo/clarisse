import { inject, injectable } from "tsyringe";
import type { AiCredentialRepository } from "../../application/ports/aiCredentialRepository.ts";
import type { ImageGenerator } from "../../application/ports/imageGenerator.ts";
import type { ImageGeneratorRegistry } from "../../application/ports/imageGeneratorRegistry.ts";
import { AiProvider } from "../../application/usecases/aiSettings/aiProvider.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { AiConfig } from "../config/types.ts";
import { OpenAiImageGenerator } from "./openai/openAiImageGenerator.ts";

/** キーが変わっていなければ生成器（＝API クライアント）を使い回すためのキャッシュ 1 件。 */
interface Cached {
  apiKey: string;
  generator: ImageGenerator;
}

/**
 * OpenAI の鍵から画像生成器を組み立てる {@link ImageGeneratorRegistry} 実装。
 *
 * **鍵は DB（設定画面で登録・暗号化）優先、無ければ env** の順で引く。他の AI 機能（記事生成・
 * トレンド取得）と同じ解決順にそろえる——画像生成だけ env しか見ないと、設定画面で登録したのに
 * 使われないという食い違いが起きる。
 *
 * 使えるかどうかは実行時に決まるので、起動時に 1 度だけ判定しない（設定画面から登録・削除できる）。
 * クライアントの生成は高いのでキーが変わらないあいだは使い回す。
 */
@injectable()
export class AiImageGeneratorRegistry implements ImageGeneratorRegistry {
  private cached: Cached | null = null;

  constructor(
    @inject(TOKENS.AI_CONFIG) private readonly config: AiConfig,
    @inject(TOKENS.AI_CREDENTIAL_REPOSITORY) private readonly credentials: AiCredentialRepository,
  ) {}

  /**
   * いま使える画像生成器を返す。
   * @returns 使える {@link ImageGenerator}。OpenAI の鍵がどこにも無ければ `null`。
   */
  async find(): Promise<ImageGenerator | null> {
    const apiKey =
      (await this.credentials.findApiKey(AiProvider.OpenAI)) ?? this.config.openAiApiKey;
    if (!apiKey) return null;
    if (this.cached?.apiKey === apiKey) return this.cached.generator;
    const generator = new OpenAiImageGenerator(apiKey);
    this.cached = { apiKey, generator };
    return generator;
  }
}
