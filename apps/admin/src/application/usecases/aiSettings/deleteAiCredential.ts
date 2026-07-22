import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { AiCredentialRepository } from "../../ports/aiCredentialRepository.ts";
import type { AiProvider } from "./aiProvider.ts";

/**
 * 登録済みの API キーを削除するユースケース。
 *
 * 削除しても env にフォールバックのキーがあればそのプロバイダは使えるままになる（設定画面の
 * 「環境変数」表示で区別できる）。
 */
@injectable()
export class DeleteAiCredential {
  constructor(
    @inject(TOKENS.AI_CREDENTIAL_REPOSITORY) private readonly repository: AiCredentialRepository,
  ) {}

  /**
   * 登録済みキーを削除する。
   * @param provider - 対象のプロバイダ。
   */
  async execute(provider: AiProvider): Promise<void> {
    await this.repository.delete(provider);
  }
}
