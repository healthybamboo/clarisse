import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { NotificationSettingsRepository } from "../../ports/notificationSettingsRepository.ts";
import { NotificationValidationError } from "./notificationValidationError.ts";

/** Google Chat の incoming webhook のホスト。ここ以外へは送らない（宛先の取り違えで鍵を撒かない）。 */
const GOOGLE_CHAT_HOST = "chat.googleapis.com";

/**
 * 通知の宛先（Google Chat の incoming webhook URL）を登録するユースケース。
 *
 * URL には `?key=…` というキーが含まれる＝**秘密情報**なので、保存は infrastructure 側で暗号化される。
 * ここでは「どこへ送ることになるか」だけを検証する: https であること、宛先が Google Chat であること。
 * 実際に届くかは登録しただけでは分からないので、確かめたい場合は設定画面のテスト送信を使う。
 */
@injectable()
export class SaveNotificationWebhook {
  constructor(
    @inject(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY)
    private readonly repository: NotificationSettingsRepository,
  ) {}

  /**
   * 宛先 URL を登録する（既存があれば置き換え）。
   * @param webhookUrl - 登録する Webhook URL（前後の空白は落とす）。
   * @throws {NotificationValidationError} URL の形が不正・https でない・Google Chat の宛先でない場合。
   * @throws {Error} マスタ鍵が未設定で暗号化できない場合。
   */
  async execute(webhookUrl: string): Promise<void> {
    const trimmed = webhookUrl.trim();
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new NotificationValidationError(
        "Webhook URL の形式が不正です。Google Chat のスペース設定でコピーした URL をそのまま貼り付けてください。",
      );
    }
    if (parsed.protocol !== "https:") {
      throw new NotificationValidationError(
        "Webhook URL は https でなければなりません（キーを含む URL を平文で送らないため）。",
      );
    }
    if (parsed.host !== GOOGLE_CHAT_HOST) {
      throw new NotificationValidationError(
        `Webhook URL の宛先が Google Chat（${GOOGLE_CHAT_HOST}）ではありません: ${parsed.host}`,
      );
    }
    await this.repository.saveWebhookUrl(trimmed);
  }
}
