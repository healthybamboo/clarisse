import { defineConfig } from "drizzle-kit";

// MariaDB（admin の編集元）の DDL は src/infrastructure/mariadb/schema.ts を正とし、
// drizzle-kit で migration を生成する（migrations/mariadb）。アプリ起動時に自動適用（db.ts）。
export default defineConfig({
  dialect: "mysql",
  schema: "./src/infrastructure/mariadb/schema.ts",
  out: "./migrations/mariadb",
});
