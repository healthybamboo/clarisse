// MariaDB の Drizzle インスタンス生成。
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import type { Pool } from "mysql2/promise";
import * as schema from "./schema.ts";

/** admin の MariaDB 用 Drizzle データベース型。 */
export type MariaDb = MySql2Database<typeof schema>;

/**
 * mysql2 プールから Drizzle の {@link MariaDb} を作る。
 * @param pool - mysql2 の接続プール。
 * @returns スキーマを型に反映した Drizzle インスタンス。
 */
export function createMariaDb(pool: Pool): MariaDb {
  return drizzle(pool, { schema, mode: "default" });
}
