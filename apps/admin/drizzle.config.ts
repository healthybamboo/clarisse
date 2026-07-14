import { defineConfig } from "drizzle-kit";

// MariaDB（admin の編集元）の DDL は src/infrastructure/mariadb/schema/（1 ファイル 1 テーブル、
// index.ts が barrel）を正とし、drizzle-kit で migration を生成する（migrations/mariadb）。
// アプリ起動時に自動適用（db.ts の migrateMariaDb）。
export default defineConfig({
  dialect: "mysql",
  schema: "./src/infrastructure/mariadb/schema/index.ts",
  out: "./migrations/mariadb",
});
