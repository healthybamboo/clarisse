import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { NotificationSettingsRepository } from "../../ports/notificationSettingsRepository.ts";
import type { Notifier } from "../../ports/notifier.ts";
import { NotificationValidationError } from "./notificationValidationError.ts";

/** テスト送信の本文。実運用の通知と見分けが付くようにする。 */
const TEST_MESSAGE = "[Clarisse] 通知のテスト送信です。これが見えていれば Webhook は届いています。";

/**
 * 登録済みの宛先へテスト送信するユースケース。
 *
 * 有効/無効・購読イベントは**見ない**（「宛先が本当に届くか」だけを確かめるため）。
 * {@link NotifyEvent} と違って失敗は例外で返す——テストの目的は失敗を見ることなので握り潰さない。
 */
@injectable()
export class SendTestNotification {
  constructor(
    @inject(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY)
    private readonly settings: NotificationSettingsRepository,
    @inject(TOKENS.NOTIFIER) private readonly notifier: Notifier,
  ) {}

  /**
   * 登録済みの宛先へテスト通知を 1 通送る。
   * @throws {NotificationValidationError} 宛先が未登録、または現在のマスタ鍵で開封できない場合。
   * @throws {Error} 送信に失敗した場合（理由をそのまま画面に出す）。
   */
  async execute(): Promise<void> {
    const webhookUrl = await this.settings.findWebhookUrl();
    if (!webhookUrl) {
      throw new NotificationValidationError(
        "Webhook URL が登録されていません（またはマスタ鍵が合わず開封できません）。登録し直してください。",
      );
    }
    await this.notifier.send(webhookUrl, TEST_MESSAGE);
  }
}
