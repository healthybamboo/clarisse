import type { AdSlot } from "@clarisse/domain";
import { mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * 編集元(MariaDB): 広告枠の設定。対応ドメイン: {@link AdSlot}。
 *
 * 行は**枠の位置ごとに 1 行**（`id` は `AdSlotKey`）。枠が増減しない限り行も増減しないので、
 * 作成日時は持たず更新日時だけを持つ。
 */
export const adSlots = mysqlTable("ad_slots", {
  /** 枠の位置（`AdSlotKey`）。 */
  id: varchar("id", { length: 64 }).primaryKey(),
  /** 何を出すか（`AdSlotMode`）。 */
  mode: varchar("mode", { length: 16 }).notNull(),
  /** 直販バナーの画像 URL。直販以外なら null。 */
  creativeImageUrl: varchar("creative_image_url", { length: 1024 }),
  /** 直販バナーの遷移先 URL。直販以外なら null。 */
  creativeLinkUrl: varchar("creative_link_url", { length: 2048 }),
  /** 広告主の表示名。 */
  creativeAdvertiser: varchar("creative_advertiser", { length: 255 }),
  /** 画像の代替テキスト。 */
  creativeAlt: varchar("creative_alt", { length: 255 }),
  /** 運用メモ（契約期間・担当など）。読者には出さない。 */
  note: text("note"),
  updatedAt: timestamp("updated_at").defaultNow().onUpdateNow().notNull(),
});
