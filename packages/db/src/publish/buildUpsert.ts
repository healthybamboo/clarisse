import { getTableColumns, getTableName } from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import type { SqlStatement, SqlValue } from "./sqlValue";

/**
 * 挿入行から `INSERT OR REPLACE`（冪等 upsert）の {@link SqlStatement} を生成する。
 *
 * 列名は drizzle のテーブルメタから解決するので手書きしない（camelCase キー → snake_case 列）。
 * `undefined` の列は省略する（DB 既定に任せる）。publish は同じ ID で再実行しても同結果になる。
 * @param table - 対象の D1 テーブル（drizzle `sqliteTable`）。
 * @param row - 挿入行（camelCase キー）。値は文字列/数値/`null`。
 * @returns 位置パラメータ化された `INSERT OR REPLACE` 文。
 */
export function buildUpsert(
  table: SQLiteTable,
  row: Record<string, SqlValue | undefined>,
): SqlStatement {
  const columns = getTableColumns(table);
  const keys = Object.keys(columns).filter((key) => row[key] !== undefined);
  const names = keys.map((key) => columns[key].name);
  const params = keys.map((key) => row[key] as SqlValue);
  const placeholders = keys.map(() => "?").join(", ");
  return {
    sql: `INSERT OR REPLACE INTO ${getTableName(table)} (${names.join(", ")}) VALUES (${placeholders})`,
    params,
  };
}

/**
 * 1 列の等値条件で削除する {@link SqlStatement} を生成する（列名は drizzle メタから解決）。
 * @param table - 対象の D1 テーブル。
 * @param column - WHERE に使う列（drizzle カラム）。
 * @param value - 一致させる値。
 * @returns `DELETE FROM ... WHERE col = ?` 文。
 */
export function buildDeleteWhere(
  table: SQLiteTable,
  column: { name: string },
  value: SqlValue,
): SqlStatement {
  return { sql: `DELETE FROM ${getTableName(table)} WHERE ${column.name} = ?`, params: [value] };
}
