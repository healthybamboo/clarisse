import type { EventBranch, EventDirection } from "@clarisse/domain";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";
import { pEvent } from "./pEvent";

/**
 * 焦点ごとに展開済みの因果ツリー（派生ビュー）。対応ドメイン: {@link EventBranch}。
 *
 * 事象グラフは共有なので、reader が焦点から毎回たどると再帰クエリが要る。そこで publish 時に
 * **焦点ごと・深さ N まで**の枝を materialize し、reader は `focal_event_id` の 1 発で読む
 * （設計: design/EVENT_GRAPH.md §3）。D1 は再生成可能なキャッシュなので、この非正規化は publish で
 * 作り直される。
 *
 * `direction`={@link EventDirection}（焦点から見た向き）、`depth`=焦点からの距離（直下が 1）、
 * `parent_event_id`=1 つ焦点寄りの事象（深さ 1 なら焦点そのもの）、`weight`=親とを結ぶリンクの強さ、
 * `sort_order`=同じ親の中での表示順。
 */
export const vEventBranch = sqliteTable(
  "v_event_branch",
  {
    focalEventId: text("focal_event_id")
      .notNull()
      .references(() => pEvent.id),
    eventId: text("event_id")
      .notNull()
      .references((): AnySQLiteColumn => pEvent.id),
    direction: text("direction").notNull(),
    depth: integer("depth").notNull(),
    parentEventId: text("parent_event_id")
      .notNull()
      .references((): AnySQLiteColumn => pEvent.id),
    weight: real("weight").notNull(),
    sortOrder: integer("sort_order").notNull(),
  },
  (t) => [
    // 1 つの焦点・向きにつき同じ事象は 1 行（publish で作り直すので upsert できる形にする）。
    primaryKey({ columns: [t.focalEventId, t.eventId, t.direction] }),
    index("ix_v_event_branch_focal").on(t.focalEventId, t.direction, t.depth),
  ],
);

/** `v_event_branch` の SELECT 行型（{@link vEventBranch} から派生）。 */
export type VEventBranchRow = InferSelectModel<typeof vEventBranch>;
/** `v_event_branch` の INSERT 行型（{@link vEventBranch} から派生）。 */
export type VEventBranchInsert = InferInsertModel<typeof vEventBranch>;
