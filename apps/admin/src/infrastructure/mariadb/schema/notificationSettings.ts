import { boolean, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * 編集元(MariaDB): 通知（Webhook）の設定。ドメインではなく admin の運用設定。
 *
 * 設定は 1 行だけ持つ（`id` は固定キー）。宛先 URL は **キーを含む秘密情報**なので、
 * `webhook` にはマスタ鍵（env の `CLARISSE_SECRET_KEY`）で封緘した文字列だけを入れる
 * ——**平文は入らない**（`ai_credentials` と同じ扱い）。`hint` は画面にマスク表示するための
 * 末尾数文字だけ（それ単体では宛先として使えない）。
 *
 * `events` は購読するイベント（`NotificationEvent` の値）をカンマ区切りで畳んだ 1 カラム。
 * 畳む/戻すは純粋関数（`packEvents`/`parseEvents`）が担い、未知の値は読むときに落とす
 * （イベント種別を増やしても migration が要らない）。`updated_at` は他テーブルと同じく DB 側で
 * 更新する（`dateStrings: true` なので読み出しは `YYYY-MM-DD HH:mm:ss` の文字列・UTC）。
 */
export const notificationSettings = mysqlTable("notification_settings", {
  id: varchar("id", { length: 16 }).primaryKey(),
  webhook: varchar("webhook", { length: 2048 }).notNull(),
  hint: varchar("hint", { length: 8 }).notNull(),
  enabled: boolean("enabled").notNull().default(true),
  events: varchar("events", { length: 255 }).notNull().default(""),
  updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().onUpdateNow().notNull(),
});
