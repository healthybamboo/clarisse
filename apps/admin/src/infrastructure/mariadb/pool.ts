import mysql, { type Pool } from "mysql2/promise";
import type { MariaDbConfig } from "../config/types.ts";

/**
 * MariaDB 接続プールを作る。
 * @param cfg - 接続設定。
 * @returns mysql2 の Pool（`dateStrings: true` で時刻は文字列で受ける）。
 */
export function createPool(cfg: MariaDbConfig): Pool {
  return mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    waitForConnections: true,
    connectionLimit: 5,
    dateStrings: true,
  });
}
