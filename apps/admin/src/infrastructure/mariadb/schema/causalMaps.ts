import type { CausalMap } from "@clarisse/domain";
import { mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { issues } from "./issues.ts";

/**
 * 編集元(MariaDB): 因果マップ（{@link issues} に 1:1）。対応ドメイン: {@link CausalMap}。
 *
 * `focal_node_id` は焦点ノードへのポインタ（ドメインでは position=FOCAL のノード）。
 */
export const causalMaps = mysqlTable("causal_maps", {
  id: varchar("id", { length: 36 }).primaryKey(),
  topicId: varchar("topic_id", { length: 36 })
    .notNull()
    .unique()
    .references(() => issues.id),
  focalNodeId: varchar("focal_node_id", { length: 36 }).notNull(),
});
