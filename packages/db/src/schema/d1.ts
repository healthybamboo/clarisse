// D1（配信）スキーマの唯一の定義（ここで 1 度だけ定義する）。
// ここを変更 → `pnpm --filter @clarisse/db db:generate` で migration を生成 →
// wrangler d1 migrations apply で適用。手書き DDL / 手書き型は作らない。
// 規約: id=TEXT / bool=INTEGER(0|1) / i18n=TEXT(JSON) / 時刻=TEXT(ISO8601)。
import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * カテゴリ（i18n 名は JSON 文字列で保持）。
 * @property name I18nText の JSON 文字列。
 */
export const categories = sqliteTable("categories", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  colorToken: text("color_token"),
  sortOrder: integer("sort_order"),
});

/**
 * イシュー（出来事）。配信の中核。
 * @property title I18nText の JSON 文字列。
 * @property summary I18nText の JSON 文字列（任意）。
 * @property publishedAt ISO 8601 UTC。
 * @property updatedAt ISO 8601 UTC。
 */
export const issues = sqliteTable(
  "issues",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    categoryId: text("category_id")
      .notNull()
      .references(() => categories.id),
    title: text("title").notNull(),
    summary: text("summary"),
    heroUrl: text("hero_url"),
    isBreaking: integer("is_breaking").notNull().default(0),
    publishedAt: text("published_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("idx_issues_cat").on(t.categoryId, sql`${t.publishedAt} DESC`)],
);
