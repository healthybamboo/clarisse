import type { ImageProvenance, Issue, PublishStatus } from "@clarisse/domain";
import { index, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import { categories } from "./categories.ts";

/**
 * 編集元(MariaDB): トピック（=Issue）。対応ドメイン: {@link Issue}。
 *
 * 下書きを含む全状態（`publish_status`）と、D1 には写さない内部項目（`editor_note`・監査列）を持つ。
 * `title`/`lead` は i18n（JSON）、`published_at` は ISO 8601 UTC 文字列。
 *
 * `updated_at`（最終更新日時）と `last_published_at`（配信キャッシュへの最終適用日時）の 2 つで
 * 「編集が配信に反映済みか」を表す（`updated_at > last_published_at` なら未適用）。両者を比較できる
 * よう、どちらも同じ `timestamp` 型で持つ（publish 時に同一の時刻を両方へ書く）。
 */
export const issues = mysqlTable(
  "issues",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    slug: varchar("slug", { length: 191 }).notNull().unique(),
    categoryId: varchar("category_id", { length: 36 })
      .notNull()
      .references(() => categories.id),
    title: text("title").notNull(),
    lead: text("lead").notNull(),
    /** 地図の中心に据える {@link Event} の ID。移行のあいだは NULL 可（1-f で必須化する）。 */
    focalEventId: varchar("focal_event_id", { length: 36 }),
    publishStatus: varchar("publish_status", { length: 16 }).$type<PublishStatus>().notNull(),
    publishedAt: varchar("published_at", { length: 32 }),
    heroImageUrl: varchar("hero_image_url", { length: 1024 }),
    // 借りてきた画像の出所。自前入稿なら NULL。画像があるのにここが空なら「誰の画像か不明」なので、
    // 生成経路では必ず一緒に入る。
    heroImageCreditOutlet: varchar("hero_image_credit_outlet", { length: 255 }),
    heroImageCreditUrl: varchar("hero_image_credit_url", { length: 2048 }),
    // 画像の出所種別（AI 生成など）。読者への表示義務が変わるので配信まで運ぶ。
    heroImageProvenance: varchar("hero_image_provenance", { length: 32 }).$type<ImageProvenance>(),
    editorNote: text("editor_note"),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().onUpdateNow().notNull(),
    /** 配信キャッシュ(D1) へ最後に反映した時刻。まだ一度も配信していなければ NULL。 */
    lastPublishedAt: timestamp("last_published_at", { mode: "string" }),
  },
  (t) => [index("ix_issues_category").on(t.categoryId)],
);
