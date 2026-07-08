// MariaDB の Drizzle インスタンス生成と migration 適用。
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import type { Pool } from "mysql2/promise";
import * as schema from "./schema.ts";

/** admin の MariaDB 用 Drizzle データベース型。 */
export type MariaDb = MySql2Database<typeof schema>;

const MIGRATIONS_DIR = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../migrations/mariadb",
);

/**
 * mysql2 プールから Drizzle の {@link MariaDb} を作る。
 * @param pool - mysql2 の接続プール。
 * @returns スキーマを型に反映した Drizzle インスタンス。
 */
export function createMariaDb(pool: Pool): MariaDb {
  return drizzle(pool, { schema, mode: "default" });
}

/**
 * 未適用の MariaDB migration を適用する（アプリ起動時に呼ぶ）。
 * @param db - {@link MariaDb}。
 * @returns 適用完了の Promise。
 */
export async function migrateMariaDb(db: MariaDb): Promise<void> {
  await migrate(db, { migrationsFolder: MIGRATIONS_DIR });
}
