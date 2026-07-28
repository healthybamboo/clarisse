import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { NotificationSettingsRepository } from "../../ports/notificationSettingsRepository.ts";
import type { NotificationEvent } from "./notificationEvent.ts";
import { NotificationValidationError } from "./notificationValidationError.ts";

/**
 * 「どのイベントで通知するか」と有効/無効を更新するユースケース。
 *
 * 宛先（Webhook URL）は触らない——購読を変えるたびにキー入りの URL を貼り直させないため。
 * イベントを 1 つも選ばずに有効化するのは「有効なのに何も飛ばない」設定なので弾く。
 */
@injectable()
export class UpdateNotificationSubscription {
  constructor(
    @inject(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY)
    private readonly repository: NotificationSettingsRepository,
  ) {}

  /**
   * 購読設定を保存する。
   * @param enabled - 通知を有効にするなら `true`。
   * @param events - 通知するイベント（interface 層で既知の値だけに絞られている前提）。
   * @throws {NotificationValidationError} 宛先が未登録・有効なのにイベントが 1 つも選ばれていない場合。
   */
  async execute(enabled: boolean, events: readonly NotificationEvent[]): Promise<void> {
    const current = await this.repository.load();
    if (!current) {
      throw new NotificationValidationError(
        "先に Webhook URL を登録してください（通知の宛先がありません）。",
      );
    }
    if (enabled && events.length === 0) {
      throw new NotificationValidationError(
        "通知するイベントを 1 つ以上選んでください（通知を止めるなら「通知を有効にする」を外してください）。",
      );
    }
    await this.repository.saveSubscription(enabled, events);
  }
}
