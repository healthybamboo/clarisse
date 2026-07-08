// admin の編集元（MariaDB）スキーマの唯一の定義（Drizzle）。
// ここを変更 → `pnpm --filter clarisse-admin db:generate` で migration を生成 →
// アプリ起動時に自動適用（db.ts の migrateMariaDb）。i18n は列で分ける。
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { char, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * MariaDB の `issues` テーブル。カラムは snake_case、TS プロパティは camelCase。
 */
export const issues = mysqlTable("issues", {
  id: char("id", { length: 36 }).primaryKey(),
  slug: varchar("slug", { length: 160 }).notNull().unique(),
  category: varchar("category", { length: 64 }).notNull().default("news"),
  titleEn: varchar("title_en", { length: 255 }).notNull(),
  titleJa: varchar("title_ja", { length: 255 }).notNull(),
  summaryEn: text("summary_en"),
  summaryJa: text("summary_ja"),
  publishedAt: timestamp("published_at", { mode: "string" }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { mode: "string" }).notNull().defaultNow().onUpdateNow(),
  createdAt: timestamp("created_at", { mode: "string" }).notNull().defaultNow(),
});

/**
 * MariaDB `issues` の SELECT 行型（スキーマから派生・手書きしない）。
 */
export type IssueRow = InferSelectModel<typeof issues>;

/**
 * MariaDB `issues` の INSERT 値型（スキーマから派生）。
 */
export type NewIssueRow = InferInsertModel<typeof issues>;
