import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { AiCredentialRepository } from "../../ports/aiCredentialRepository.ts";
import type { AiProvider } from "./aiProvider.ts";
import { AiSettingsValidationError } from "./aiSettingsValidationError.ts";

/** 明らかに短すぎる入力（貼り付け失敗・伏字のコピー）を弾く下限。 */
const MIN_KEY_LENGTH = 16;

/**
 * AI プロバイダの API キーを登録するユースケース。
 *
 * 値そのものの正しさは API を叩くまで分からないので、ここでは明らかな誤入力だけを弾いて保管に回す
 * （実際に使えるかは生成時に分かる）。保存は infrastructure 側で暗号化される。
 */
@injectable()
export class SaveAiCredential {
  constructor(
    @inject(TOKENS.AI_CREDENTIAL_REPOSITORY) private readonly repository: AiCredentialRepository,
  ) {}

  /**
   * API キーを登録する。
   * @param provider - 対象のプロバイダ。
   * @param apiKey - 登録する平文のキー（前後の空白は落とす）。
   * @throws {AiSettingsValidationError} キーが空・短すぎる場合。
   * @throws {Error} マスタ鍵が未設定で暗号化できない場合。
   */
  async execute(provider: AiProvider, apiKey: string): Promise<void> {
    const trimmed = apiKey.trim();
    if (trimmed.length < MIN_KEY_LENGTH) {
      throw new AiSettingsValidationError(
        `API キーが短すぎます（${MIN_KEY_LENGTH} 文字以上）。貼り付けに失敗していないか確認してください。`,
      );
    }
    await this.repository.save(provider, trimmed);
  }
}
