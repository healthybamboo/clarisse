import { mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * 編集元(MariaDB): AI プロバイダの API キー（暗号化して保存）。
 *
 * `secret` はマスタ鍵（env の `CLARISSE_SECRET_KEY`）で封緘した文字列で、**平文は入らない**。
 * `hint` は画面にマスク表示するための末尾数文字だけ（それ単体では鍵として使えない）。
 * プロバイダごとに 1 行（`provider` が主キー）。`updated_at` は他テーブルと同じく DB 側で
 * 更新する（`dateStrings: true` なので読み出しは `YYYY-MM-DD HH:mm:ss` の文字列。DB のタイムゾーンは
 * UTC なので、画面に出すときは UTC であることを明示する）。
 */
export const aiCredentials = mysqlTable("ai_credentials", {
  provider: varchar("provider", { length: 16 }).primaryKey(),
  secret: varchar("secret", { length: 1024 }).notNull(),
  hint: varchar("hint", { length: 8 }).notNull(),
  updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().onUpdateNow().notNull(),
});
