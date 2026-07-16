// reader（Workers）= D1 の型付き読み取り。@clarisse/db のメインエントリは Workers 安全なので
// node:* を持ち込まない（web が import する）。書き込み（wrangler 実行）は @clarisse/db/node 側。
import type { D1Database } from "@cloudflare/workers-types";
import { type DrizzleD1Database, drizzle } from "drizzle-orm/d1";
import * as schema from "../schema/d1";

/** reader（配信 D1）用の Drizzle データベース型。スキーマを型に反映した読み取り専用の入口。 */
export type ReaderDb = DrizzleD1Database<typeof schema>;

/**
 * Workers の D1 バインディングから配信用の {@link ReaderDb} を作る。
 *
 * reader はこの型付き Drizzle 経由でのみ D1 を読む（手書き SQL・文字列連結はしない）。
 * 返す DB はスキーマ（`schema/d1`）を型に反映するので、`db.select().from(schema.vTopicCard)` の
 * ように列名・型が保証される。
 * @param d1 - Workers の D1 バインディング（Astro なら `Astro.locals.runtime.env.DB`）。
 * @returns スキーマ型付きの読み取り用 Drizzle インスタンス。
 */
export function createReaderDb(d1: D1Database): ReaderDb {
  return drizzle(d1, { schema });
}
