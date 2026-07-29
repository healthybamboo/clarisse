import { boolean, int, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * 編集元(MariaDB): 自動運用（生成 → 審査 → 公開）の設定。admin の運用設定（D1 へは写さない）。
 * 対応 DTO: {@link import("../../../application/pipeline/pipelineSettings.ts").PipelineSettings}。
 *
 * 設定は 1 行だけ持つ（`id` は固定キー）。`auto_publish` の既定は **false**——行が無い/初期状態で
 * 記事が勝手に公開されることがないようにする（オンにしたことが行として残る）。
 */
export const pipelineSettings = mysqlTable("pipeline_settings", {
  id: varchar("id", { length: 16 }).primaryKey(),
  autoPublish: boolean("auto_publish").notNull().default(false),
  passingScore: int("passing_score").notNull().default(80),
  updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().onUpdateNow().notNull(),
});
