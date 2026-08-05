import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * 直販広告のクリック数（日別）。
 *
 * **`m_` は「計測」を表す新しい接頭辞**。`p_`/`v_` は編集元(MariaDB) から publish される
 * 再生成可能な配信キャッシュだが、これは **reader が書き、admin が読む**唯一の原本で、
 * 消すと二度と戻らない。publish で上書きしてはいけないので、名前で系統を分ける。
 *
 * 行は「枠 × 日」。クリックは表示に比べて桁違いに少ないので、発生のたびに 1 行を upsert しても
 * 書き込み量は問題にならない（インプレッションを同じやり方で数えると桁が変わるのでやらない）。
 */
export const mAdClick = sqliteTable(
  "m_ad_click",
  {
    /** 枠の位置（`AdSlotKey`）。 */
    slotId: text("slot_id").notNull(),
    /** 集計日（`YYYY-MM-DD`・UTC）。 */
    day: text("day").notNull(),
    /** その日のクリック数。 */
    clicks: integer("clicks").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.slotId, t.day] })],
);

/** `m_ad_click` の SELECT 行型（{@link mAdClick} から派生）。 */
export type MAdClickRow = InferSelectModel<typeof mAdClick>;
/** `m_ad_click` の INSERT 行型（{@link mAdClick} から派生）。 */
export type MAdClickInsert = InferInsertModel<typeof mAdClick>;
