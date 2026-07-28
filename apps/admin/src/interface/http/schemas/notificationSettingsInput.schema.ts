// HTTP ルート入力（通知設定フォーム）の境界検証。
// ここでは形（文字列か・既知のイベント値か）だけを見て、「Google Chat の宛先か」「宛先が登録済みか」は
// ユースケース（SaveNotificationWebhook / UpdateNotificationSubscription）が判断する。
import { z } from "zod";
import { NotificationEvent } from "../../../application/usecases/notification/notificationEvent.ts";

/**
 * 同名のチェックボックス群が 0 個/1 個/複数で届く形を配列へ揃える。
 *
 * Hono の `parseBody({ all: true })` は 1 個なら文字列・複数なら配列・0 個なら `undefined` を返す。
 */
const CheckboxValues = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]));

/**
 * Webhook URL 登録の HTTP 入力スキーマ。URL の妥当性（https・Google Chat か）はユースケースが見る。
 */
export const NotificationWebhookInputSchema = z.object({
  webhookUrl: z.string().min(1, "Webhook URL を入力してください"),
});

/**
 * 購読（有効/無効・通知するイベント）の HTTP 入力。
 * @property enabled - 通知を有効にするなら `true`（チェックボックスの有無で決まる）。
 * @property events - 通知するイベント。未知の値は落としてある。
 */
export interface NotificationSubscriptionInput {
  enabled: boolean;
  events: NotificationEvent[];
}

/**
 * 購読設定の HTTP 入力スキーマ。`parse` すると {@link NotificationSubscriptionInput} を返す。
 *
 * チェックボックスは「チェックされた項目だけが届く」ので、未チェック＝未送信を `false`/除外として扱う。
 * 未知のイベント値（古いフォーム・手で叩かれた POST）は黙って落とす。
 */
export const NotificationSubscriptionInputSchema = z
  .object({ enabled: z.string().optional(), events: CheckboxValues })
  .transform(
    (value): NotificationSubscriptionInput => ({
      enabled: value.enabled !== undefined,
      events: Object.values(NotificationEvent).filter((known) => value.events.includes(known)),
    }),
  );
