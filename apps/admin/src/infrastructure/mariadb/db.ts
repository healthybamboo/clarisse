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

/** 起動時マイグレーションの接続リトライ設定（MariaDB がまだ Ready でない起動直後に耐える）。 */
const MIGRATE_MAX_ATTEMPTS = 30;
/** リトライ間隔（ミリ秒）。`MIGRATE_MAX_ATTEMPTS × これ` ぶんだけ待つ（既定 30×2s = 60s）。 */
const MIGRATE_RETRY_DELAY_MS = 2000;

/**
 * ミリ秒だけ待つ。
 * @param ms - 待機ミリ秒。
 * @returns 経過後に解決する Promise。
 */
function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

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
 * k3s では admin と MariaDB が同時に起動しうるため、MariaDB がまだ Ready でない起動直後の
 * 接続エラーで即クラッシュしないよう、接続できるまで一定回数リトライする（クラッシュ→readiness
 * 未達→rollout タイムアウトを防ぐ）。最終的に失敗したら送出する（本当の migration エラーは表に出す）。
 * @param db - 対象の {@link MariaDb}。
 * @throws {Error} リトライ上限まで migration が成功しなかった場合（最後のエラーを送出）。
 */
export async function migrateMariaDb(db: MariaDb): Promise<void> {
  for (let attempt = 1; attempt <= MIGRATE_MAX_ATTEMPTS; attempt += 1) {
    try {
      await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
      return;
    } catch (error) {
      if (attempt >= MIGRATE_MAX_ATTEMPTS) throw error;
      const reason = error instanceof Error ? error.message : String(error);
      console.warn(
        `migrateMariaDb: 試行 ${attempt}/${MIGRATE_MAX_ATTEMPTS} が失敗（${reason}）。${MIGRATE_RETRY_DELAY_MS}ms 後に再試行します。`,
      );
      await delay(MIGRATE_RETRY_DELAY_MS);
    }
  }
}
