import { mysqlTable, varchar } from "drizzle-orm/mysql-core";

/**
 * 編集元(MariaDB): AI オーサリング支援の設定。ドメインではなく admin の運用設定。
 *
 * 設定は 1 行だけ持つ（`id` は固定キー）。API キーは env（Secrets）に置き、ここには保存しない
 * ——DB に鍵を書くと bump/バックアップ経由で漏れる面が増えるため。
 */
export const aiSettings = mysqlTable("ai_settings", {
  id: varchar("id", { length: 16 }).primaryKey(),
  provider: varchar("provider", { length: 16 }).notNull(),
  model: varchar("model", { length: 64 }).notNull(),
});
