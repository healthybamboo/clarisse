import type { Category, PublishStatus } from "@clarisse/domain";
import { mysqlTable, text, varchar } from "drizzle-orm/mysql-core";

/**
 * 編集元(MariaDB): 記事カテゴリ（共有マスタ）。対応ドメイン: {@link Category}。
 *
 * 編集元は全状態を持つため `publish_status` に下書きを含む（D1 には Published のみ写す）。
 */
export const categories = mysqlTable("categories", {
  id: varchar("id", { length: 36 }).primaryKey(),
  slug: varchar("slug", { length: 191 }).notNull().unique(),
  name: text("name").notNull(),
  colorToken: varchar("color_token", { length: 64 }).notNull(),
  publishStatus: varchar("publish_status", { length: 16 }).$type<PublishStatus>().notNull(),
});
