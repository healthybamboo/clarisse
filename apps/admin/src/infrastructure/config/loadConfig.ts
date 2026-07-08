// 環境変数は「外から来て型が保証できない」境界なので zod で検証してから値を組み立てる。
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { AdminConfig } from "./types.ts";

const HERE = dirname(fileURLToPath(import.meta.url)); // apps/admin/src/infrastructure/config
const ADMIN_DIR = resolve(HERE, "..", "..", ".."); // apps/admin

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8787),
  READER_URL: z.string().url().default("http://localhost:4321"),
  MARIADB_HOST: z.string().default("127.0.0.1"),
  MARIADB_PORT: z.coerce.number().int().positive().default(3307),
  MARIADB_USER: z.string().default("clarisse"),
  MARIADB_PASSWORD: z.string().default("clarisse"),
  MARIADB_DATABASE: z.string().default("clarisse_admin"),
  D1_TARGET: z.enum(["local", "remote"]).default("local"),
  WRANGLER_ENV: z.string().default("production"),
  D1_DATABASE: z.string().optional(),
  WEB_DIR: z.string().optional(),
});

/**
 * process.env を検証して admin 設定へ組み立てる。
 * @returns 解決済みの {@link AdminConfig}。
 * @throws {z.ZodError} 環境変数が不正な場合（起動時に落とす）。
 */
export function loadConfig(): AdminConfig {
  const env = EnvSchema.parse(process.env);
  return {
    port: env.PORT,
    readerUrl: env.READER_URL,
    mariadb: {
      host: env.MARIADB_HOST,
      port: env.MARIADB_PORT,
      user: env.MARIADB_USER,
      password: env.MARIADB_PASSWORD,
      database: env.MARIADB_DATABASE,
    },
    d1: {
      target: env.D1_TARGET,
      wranglerEnv: env.WRANGLER_ENV,
      database:
        env.D1_DATABASE ??
        (env.D1_TARGET === "remote" && env.WRANGLER_ENV === "staging"
          ? "clarisse-stg"
          : "clarisse"),
      adminDir: ADMIN_DIR,
      webDir: env.WEB_DIR ?? resolve(ADMIN_DIR, "..", "web"),
    },
  };
}
