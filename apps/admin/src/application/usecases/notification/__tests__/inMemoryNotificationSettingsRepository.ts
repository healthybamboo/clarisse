import type {
  NotificationSettingsRepository,
  NotificationSettingsSummary,
} from "../../../ports/notificationSettingsRepository.ts";
import { NotificationEvent } from "../notificationEvent.ts";

/**
 * 通知設定を実 DB なしで保持するテスト用リポジトリ（{@link NotificationSettingsRepository}）。
 *
 * 宛先の平文をそのまま持つ（本物は暗号化して DB に置く）。マスタ鍵が無い環境と、鍵を入れ替えて
 * 開封できなくなった状態も再現できるようにしてある。
 */
export class InMemoryNotificationSettingsRepository implements NotificationSettingsRepository {
  /** 登録済みの宛先（平文）。未登録なら `null`。 */
  webhookUrl: string | null = null;

  /** 現在の購読設定。宛先が未登録なら意味を持たない。 */
  enabled = true;

  /** 購読しているイベント。 */
  events: NotificationEvent[] = [NotificationEvent.AiGenerationCompleted];

  /**
   * @param storable - 画面から登録できる（マスタ鍵がある）状態にするなら `true`。
   * @param openable - 登録済みの宛先を開封できる状態にするなら `true`（鍵の入れ替えを模す）。
   */
  constructor(
    private readonly storable = true,
    private readonly openable = true,
  ) {}

  /**
   * 画面からの宛先登録が可能かを返す。
   * @returns 登録できるなら `true`。
   */
  canStore(): boolean {
    return this.storable;
  }

  /**
   * 登録済み設定の要約を返す。
   * @returns 要約。未登録なら `null`。
   */
  async load(): Promise<NotificationSettingsSummary | null> {
    if (this.webhookUrl === null) return null;
    return {
      hint: this.webhookUrl.slice(-4),
      enabled: this.enabled,
      events: [...this.events],
      updatedAt: "2026-07-29 09:15:00",
      usable: this.openable,
    };
  }

  /**
   * 宛先の Webhook URL（平文）を返す。
   * @returns 平文の URL。未登録・開封できない場合は `null`。
   */
  async findWebhookUrl(): Promise<string | null> {
    return this.openable ? this.webhookUrl : null;
  }

  /**
   * 宛先を登録する。
   * @param webhookUrl - 保存する URL。
   * @throws {Error} 保存できない（マスタ鍵が無い）状態の場合。
   */
  async saveWebhookUrl(webhookUrl: string): Promise<void> {
    if (!this.storable) throw new Error("cannot store");
    this.webhookUrl = webhookUrl;
  }

  /**
   * 購読設定を更新する。宛先が未登録なら何もしない。
   * @param enabled - 有効にするなら `true`。
   * @param events - 購読するイベント。
   */
  async saveSubscription(enabled: boolean, events: readonly NotificationEvent[]): Promise<void> {
    if (this.webhookUrl === null) return;
    this.enabled = enabled;
    this.events = [...events];
  }

  /**
   * 登録済みの設定を消す。
   */
  async delete(): Promise<void> {
    this.webhookUrl = null;
  }
}
