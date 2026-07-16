// MariaDB の Drizzle インスタンス生成と migration 自動適用。
import { resolve } from "node:path";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import type { Pool } from "mysql2/promise";
import * as schema from "./schema/index.ts";

/** admin の MariaDB 用 Drizzle データベース型。 */
export type MariaDb = MySql2Database<typeof schema>;

// migration 出力先（drizzle.config の out と一致）。バンドル後（dist/）でも動くよう、アプリの
// 実行ディレクトリ基準で解決する（pnpm は各スクリプトを apps/admin を cwd にして実行する）。
const MIGRATIONS_FOLDER = resolve(process.cwd(), "migrations/mariadb");

/**
 * mysql2 プールから Drizzle の {@link MariaDb} を作る。
 * @param pool - mysql2 の接続プール。
 * @returns スキーマを型に反映した Drizzle インスタンス。
 */
export function createMariaDb(pool: Pool): MariaDb {
  return drizzle(pool, { schema, mode: "default" });
}

/**
 * 未適用の MariaDB migration をすべて適用する（アプリ起動時に呼ぶ）。
 *
 * `migrations/mariadb/` の drizzle 生成 migration を冪等に適用する（適用済みは飛ばす）。
 * @param db - 対象の {@link MariaDb}。
 */
export async function migrateMariaDb(db: MariaDb): Promise<void> {
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
}
