import type { Region } from "@clarisse/domain";
import { mysqlTable, text, varchar } from "drizzle-orm/mysql-core";

/**
 * 編集元(MariaDB): 配信国/地域カタログ。対応ドメイン: {@link Region}。
 *
 * `name` は i18n（JSON）。配信スコープの設定なので publish_status は持たない。
 */
export const regions = mysqlTable("regions", {
  id: varchar("id", { length: 36 }).primaryKey(),
  code: varchar("code", { length: 8 }).notNull().unique(),
  name: text("name").notNull(),
});
