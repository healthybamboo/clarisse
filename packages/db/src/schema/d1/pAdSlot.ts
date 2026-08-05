import type { AdSlot } from "@clarisse/domain";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * 広告枠設定の配信投影。対応ドメイン: {@link AdSlot}。
 *
 * 行は**枠の数だけ**（位置ごとに 1 行）。記事のように増え続けないので索引は主キーだけでよい。
 * reader は全件読んでキーで引く（高々数行）。
 */
export const pAdSlot = sqliteTable("p_ad_slot", {
  /** 枠の位置（`AdSlotKey`）。ドメインの ID と同じ値。 */
  id: text("id").primaryKey(),
  /** 何を出すか（`AdSlotMode`）。 */
  mode: text("mode").notNull(),
  /** 直販バナーの画像 URL。直販以外なら null。 */
  creativeImageUrl: text("creative_image_url"),
  /** 直販バナーの遷移先 URL。直販以外なら null。 */
  creativeLinkUrl: text("creative_link_url"),
  /** 広告主の表示名。直販以外なら null。 */
  creativeAdvertiser: text("creative_advertiser"),
  /** 画像の代替テキスト。 */
  creativeAlt: text("creative_alt"),
});

/** `p_ad_slot` の SELECT 行型（{@link pAdSlot} から派生）。 */
export type PAdSlotRow = InferSelectModel<typeof pAdSlot>;
/** `p_ad_slot` の INSERT 行型（{@link pAdSlot} から派生）。 */
export type PAdSlotInsert = InferInsertModel<typeof pAdSlot>;
