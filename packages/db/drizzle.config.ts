import { defineConfig } from "drizzle-kit";

// D1 の DDL は Drizzle スキーマ（src/schema/d1/ = 1 ファイル 1 テーブル、index.ts が barrel）を
// 唯一の正とし、migration を drizzle-kit で生成する（packages/db/migrations/d1）。
// 生成した migration は wrangler d1 migrations apply で D1 に適用する。
export default defineConfig({
  dialect: "sqlite",
  driver: "d1-http",
  schema: "./src/schema/d1/index.ts",
  out: "./migrations/d1",
});
