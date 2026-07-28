import { eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type {
  NotificationSettingsRepository,
  NotificationSettingsSummary,
} from "../../application/ports/notificationSettingsRepository.ts";
import {
  NotificationEvent,
  packEvents,
} from "../../application/usecases/notification/notificationEvent.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { SecretBox } from "../crypto/secretBox.ts";
import type { MariaDb } from "./db.ts";
import type {
  NotificationSettingsMapper,
  NotificationSettingsRow,
} from "./mapper/notificationSettings.mapper.ts";
import { notificationSettings } from "./schema/index.ts";

/** 設定は 1 行だけ持つので固定キーで upsert する。 */
const ROW_ID = "default";

/** マスク表示に使う末尾の文字数（Webhook URL のキー末尾）。 */
const HINT_LENGTH = 4;

/**
 * 通知設定保管の MariaDB 実装（{@link NotificationSettingsRepository}）。
 *
 * 宛先 URL は {@link SecretBox} で封緘してから書き、読むときに開封する。**平文は DB に入らない。**
 * マスタ鍵が未設定なら保存を拒否し（平文で保存するくらいなら断る）、読み取りは `null` を返す。
 * 設定は固定キーの 1 行だけ。
 */
@injectable()
export class MariaDbNotificationSettingsRepository implements NotificationSettingsRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.NOTIFICATION_SETTINGS_MAPPER)
    private readonly toSummary: NotificationSettingsMapper,
    @inject(TOKENS.SECRET_BOX) private readonly box: SecretBox | null,
  ) {}

  /**
   * 画面からの宛先登録が可能か（マスタ鍵が設定されているか）を返す。
   * @returns 登録できるなら `true`。
   */
  canStore(): boolean {
    return this.box !== null;
  }

  /**
   * 登録済み設定の要約を返す（宛先の平文は返さない）。
   *
   * 開封を試して `usable` を立てる（マスタ鍵を入れ替えた行を画面で気づけるようにする）。
   * @returns 要約。未登録なら `null`。
   */
  async load(): Promise<NotificationSettingsSummary | null> {
    const row = await this.findRow();
    return row ? this.toSummary.mapWith(row, this.canOpen(row)) : null;
  }

  /**
   * 宛先の Webhook URL（平文）を取り出す。
   * @returns 平文の URL。未登録・マスタ鍵が無い・開封できない場合は `null`。
   */
  async findWebhookUrl(): Promise<string | null> {
    if (!this.box) return null;
    const row = await this.findRow();
    if (!row) return null;
    try {
      return this.box.open(row.webhook);
    } catch {
      // マスタ鍵を入れ替えた・行が壊れている。使えないものは使えないとして扱う
      //（画面には load の usable=false で出る）。
      return null;
    }
  }

  /**
   * 宛先の Webhook URL を封緘して登録する（既存があれば置き換え）。
   *
   * 初回登録では「有効・全イベント購読」を既定にし、既存行があるときは購読設定を触らない。
   * @param webhookUrl - 保存する平文の URL。
   * @throws {Error} マスタ鍵が未設定の場合。
   */
  async saveWebhookUrl(webhookUrl: string): Promise<void> {
    if (!this.box) {
      throw new Error(
        "CLARISSE_SECRET_KEY が設定されていないため、Webhook URL を保存できません（平文では保存しません）。",
      );
    }
    // updated_at は DB 側（DEFAULT/ON UPDATE CURRENT_TIMESTAMP）に任せる。
    const webhook = this.box.seal(webhookUrl);
    const hint = webhookUrl.slice(-HINT_LENGTH);
    await this.db
      .insert(notificationSettings)
      .values({
        id: ROW_ID,
        webhook,
        hint,
        enabled: true,
        events: packEvents(Object.values(NotificationEvent)),
      })
      .onDuplicateKeyUpdate({ set: { webhook, hint } });
  }

  /**
   * 購読（有効/無効・通知するイベント）を更新する。宛先が未登録なら何もしない。
   * @param enabled - 通知を有効にするなら `true`。
   * @param events - 通知するイベント。
   */
  async saveSubscription(enabled: boolean, events: readonly NotificationEvent[]): Promise<void> {
    await this.db
      .update(notificationSettings)
      .set({ enabled, events: packEvents(events) })
      .where(eq(notificationSettings.id, ROW_ID));
  }

  /**
   * 登録済みの設定を削除する（宛先ごと消す）。
   */
  async delete(): Promise<void> {
    await this.db.delete(notificationSettings).where(eq(notificationSettings.id, ROW_ID));
  }

  /**
   * 固定キーの 1 行を読む。
   * @returns 該当行。無ければ `undefined`。
   */
  private async findRow(): Promise<NotificationSettingsRow | undefined> {
    const [row] = await this.db
      .select()
      .from(notificationSettings)
      .where(eq(notificationSettings.id, ROW_ID));
    return row;
  }

  /**
   * 行が現在のマスタ鍵で開封できるかを試す。
   * @param row - 判定する行。
   * @returns 開封できれば `true`。
   */
  private canOpen(row: NotificationSettingsRow): boolean {
    if (!this.box) return false;
    try {
      this.box.open(row.webhook);
      return true;
    } catch {
      return false;
    }
  }
}
