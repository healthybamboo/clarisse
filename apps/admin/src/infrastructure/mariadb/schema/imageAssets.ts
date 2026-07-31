import type {
  ImageBrightness,
  ImageColorTone,
  ImageComposition,
  ImageMood,
  ImageProvenance,
} from "@clarisse/domain";
import { boolean, index, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";

/**
 * 編集元(MariaDB): 画像ライブラリの 1 枚。対応ドメイン:
 * {@link import("@clarisse/domain").ImageAsset}。
 *
 * 記事ごとに画像を作らず**貯めた中から選ぶ**ための資産。検索で引くので、プロパティは JSON へ
 * 畳まず**列として持つ**（`topic_field` や `has_people` で直接絞れる必要がある）。自由キーワードだけは
 * 件数が可変なので JSON。
 *
 * `provenance` と `credit_required` は必ず持つ——出所が分からない画像は載せられず、AI 生成画像は
 * 読者に明示する必要がある。
 */
export const imageAssets = mysqlTable(
  "image_assets",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    url: varchar("url", { length: 1024 }).notNull(),
    provenance: varchar("provenance", { length: 32 }).$type<ImageProvenance>().notNull(),
    licenseName: varchar("license_name", { length: 255 }),
    creditRequired: boolean("credit_required").notNull().default(false),
    creditText: varchar("credit_text", { length: 512 }),
    subject: varchar("subject", { length: 255 }).notNull(),
    scene: varchar("scene", { length: 255 }).notNull().default(""),
    topicField: varchar("topic_field", { length: 255 }).notNull(),
    mood: varchar("mood", { length: 16 }).$type<ImageMood>().notNull(),
    dominantColor: varchar("dominant_color", { length: 64 }).notNull().default(""),
    colorTone: varchar("color_tone", { length: 16 }).$type<ImageColorTone>().notNull(),
    brightness: varchar("brightness", { length: 16 }).$type<ImageBrightness>().notNull(),
    composition: varchar("composition", { length: 16 }).$type<ImageComposition>().notNull(),
    hasPeople: boolean("has_people").notNull().default(false),
    hasText: boolean("has_text").notNull().default(false),
    /** 自由キーワードの JSON 配列（件数が可変なので列にできない）。 */
    keywords: text("keywords"),
  },
  (t) => [index("ix_image_assets_field").on(t.topicField)],
);
