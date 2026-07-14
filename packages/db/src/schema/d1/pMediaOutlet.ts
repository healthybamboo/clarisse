import type { Outlet } from "@clarisse/domain";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * 報道ソース（媒体）の配信投影。対応ドメイン: {@link Outlet}。
 *
 * 共有マスタ。`name` は i18n JSON、`type` は {@link Outlet} の `MediaType` の値。
 */
export const pMediaOutlet = sqliteTable("p_media_outlet", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  type: text("type").notNull(),
});

/** `p_media_outlet` の SELECT 行型（{@link pMediaOutlet} から派生）。 */
export type PMediaOutletRow = InferSelectModel<typeof pMediaOutlet>;
/** `p_media_outlet` の INSERT 行型（{@link pMediaOutlet} から派生）。 */
export type PMediaOutletInsert = InferInsertModel<typeof pMediaOutlet>;
