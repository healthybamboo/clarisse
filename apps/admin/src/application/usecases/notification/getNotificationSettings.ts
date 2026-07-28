import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type {
  NotificationSettingsRepository,
  NotificationSettingsSummary,
} from "../../ports/notificationSettingsRepository.ts";

/**
 * 設定画面が要る「いま通知はどうなっているか」。
 * @property canStoreKeys - 画面から宛先を登録できるか（マスタ鍵が設定されているか）。
 * @property settings - 登録済み設定の要約（平文は含まない）。未登録なら `null`。
 */
export interface NotificationSettingsView {
  canStoreKeys: boolean;
  settings: NotificationSettingsSummary | null;
}

/**
 * 通知設定を画面表示用に解決するユースケース。
 *
 * 宛先 URL の平文は**返さない**（登録済みかどうかと、末尾数文字のマスクだけ）。
 */
@injectable()
export class GetNotificationSettings {
  constructor(
    @inject(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY)
    private readonly repository: NotificationSettingsRepository,
  ) {}

  /**
   * 登録状況と購読設定を返す。
   * @returns 解決結果（{@link NotificationSettingsView}）。
   */
  async execute(): Promise<NotificationSettingsView> {
    return {
      canStoreKeys: this.repository.canStore(),
      settings: await this.repository.load(),
    };
  }
}
