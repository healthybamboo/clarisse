import type { Category } from "@clarisse/domain";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * 記事カテゴリの配信投影。対応ドメイン: {@link Category}。
 *
 * 共有マスタ。`name` は i18n JSON。
 */
export const pCategory = sqliteTable("p_category", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  colorToken: text("color_token").notNull(),
});

/** `p_category` の SELECT 行型（{@link pCategory} から派生）。 */
export type PCategoryRow = InferSelectModel<typeof pCategory>;
/** `p_category` の INSERT 行型（{@link pCategory} から派生）。 */
export type PCategoryInsert = InferInsertModel<typeof pCategory>;
