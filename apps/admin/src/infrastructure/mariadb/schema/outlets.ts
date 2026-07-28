import type { MediaType, Outlet, PublishStatus } from "@clarisse/domain";
import { RegionCode } from "@clarisse/domain";
import { mysqlTable, text, varchar } from "drizzle-orm/mysql-core";

/**
 * 編集元(MariaDB): 報道ソース（媒体・共有マスタ）。対応ドメイン: {@link Outlet}。
 *
 * `type` は {@link MediaType} の値。`region_code` は配信リージョン（{@link RegionCode}）。
 * `publish_status` に下書きを含む。
 */
export const outlets = mysqlTable("outlets", {
  id: varchar("id", { length: 36 }).primaryKey(),
  slug: varchar("slug", { length: 191 }).notNull().unique(),
  name: text("name").notNull(),
  type: varchar("type", { length: 24 }).$type<MediaType>().notNull(),
  regionCode: varchar("region_code", { length: 8 })
    .$type<RegionCode>()
    .notNull()
    .default(RegionCode.International),
  publishStatus: varchar("publish_status", { length: 16 }).$type<PublishStatus>().notNull(),
});
