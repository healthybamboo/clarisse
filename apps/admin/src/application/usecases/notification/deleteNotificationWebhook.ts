import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { NotificationSettingsRepository } from "../../ports/notificationSettingsRepository.ts";

/**
 * 通知の宛先（Webhook）を削除するユースケース。
 *
 * 宛先ごと消すので、以降はどのイベントでも通知は飛ばない（購読設定も一緒に消える）。
 */
@injectable()
export class DeleteNotificationWebhook {
  constructor(
    @inject(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY)
    private readonly repository: NotificationSettingsRepository,
  ) {}

  /**
   * 登録済みの宛先を削除する。未登録でも何も起きない（冪等）。
   */
  async execute(): Promise<void> {
    await this.repository.delete();
  }
}
