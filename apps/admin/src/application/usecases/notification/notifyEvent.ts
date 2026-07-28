import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { NotificationSettingsRepository } from "../../ports/notificationSettingsRepository.ts";
import type { Notifier } from "../../ports/notifier.ts";
import type { NotificationEvent } from "./notificationEvent.ts";

/**
 * イベントが起きたことを通知するユースケース。
 *
 * 「送るかどうか」の判断（宛先があるか・有効か・そのイベントを購読しているか）をここに集約し、
 * 呼び出し側（生成ユースケース）は起きた事実を伝えるだけにする。
 *
 * **通知の失敗で本処理を壊さない**のが最重要の契約: 宛先未登録も送信失敗も例外にせず、
 * サーバログに残して `false` を返す（通知が落ちたせいで生成結果が捨てられてはいけない）。
 */
@injectable()
export class NotifyEvent {
  constructor(
    @inject(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY)
    private readonly settings: NotificationSettingsRepository,
    @inject(TOKENS.NOTIFIER) private readonly notifier: Notifier,
  ) {}

  /**
   * イベントを通知する（購読していなければ何もしない）。
   * @param event - 起きたイベント。
   * @param text - 通知の本文（プレーンテキスト）。
   * @returns 実際に送信できたら `true`。送らなかった・失敗した場合は `false`（例外は投げない）。
   */
  async execute(event: NotificationEvent, text: string): Promise<boolean> {
    try {
      const current = await this.settings.load();
      if (!current?.enabled || !current.events.includes(event)) return false;
      const webhookUrl = await this.settings.findWebhookUrl();
      if (!webhookUrl) return false;
      await this.notifier.send(webhookUrl, text);
      return true;
    } catch (error) {
      // 宛先 URL はキーを含むのでログに出さない（理由だけ残す）。
      console.warn(`[notification] 送信に失敗しました (${event}):`, this.reasonOf(error));
      return false;
    }
  }

  /**
   * 例外から画面/ログに出せる理由だけを取り出す。
   * @param error - 捕まえた例外。
   * @returns 理由の文字列。
   */
  private reasonOf(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
