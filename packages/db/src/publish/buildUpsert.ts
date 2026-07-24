import { getTableColumns, getTableName } from "drizzle-orm";
import { getTableConfig, type SQLiteTable } from "drizzle-orm/sqlite-core";
import type { SqlStatement, SqlValue } from "./sqlValue";

/**
 * 挿入行から `INSERT ... ON CONFLICT DO UPDATE`（冪等 upsert）の {@link SqlStatement} を生成する。
 *
 * 列名は drizzle のテーブルメタから解決するので手書きしない（camelCase キー → snake_case 列）。
 * `undefined` の列は省略する（DB 既定に任せる）。publish は同じ ID で再実行しても同結果になる。
 *
 * **`INSERT OR REPLACE` は使わない**: 競合行を「削除してから挿入」するため、その行を参照する
 * 既存行があると削除の時点で外部キー制約に引っかかる（2 回目以降の publish が必ず失敗する）。
 * `ON CONFLICT DO UPDATE` は行を消さずに更新するので、参照されていても安全。
 * @param table - 対象の D1 テーブル（drizzle `sqliteTable`）。主キー（列単位でも複合でも可）を持つ必要がある。
 * @param row - 挿入行（camelCase キー）。値は文字列/数値/`null`。
 * @returns 位置パラメータ化された upsert 文。
 * @throws {Error} テーブルに主キー列が無く、競合対象を決められない場合。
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

  // 主キーは列単位（`.primaryKey()`）と複合（`primaryKey({ columns })`）の両方がありうる。
  const columnPrimaries = Object.keys(columns)
    .filter((key) => columns[key].primary)
    .map((key) => columns[key].name);
  const compositePrimaries = getTableConfig(table).primaryKeys.flatMap((pk) =>
    pk.columns.map((column) => column.name),
  );
  const conflictNames = columnPrimaries.length > 0 ? columnPrimaries : compositePrimaries;
  if (conflictNames.length === 0) {
    throw new Error(`table ${getTableName(table)} has no primary key column for upsert`);
  }
  const updates = names
    .filter((name) => !conflictNames.includes(name))
    .map((name) => `${name} = excluded.${name}`);
  const onConflict =
    updates.length === 0
      ? `ON CONFLICT(${conflictNames.join(", ")}) DO NOTHING`
      : `ON CONFLICT(${conflictNames.join(", ")}) DO UPDATE SET ${updates.join(", ")}`;

  return {
    sql: `INSERT INTO ${getTableName(table)} (${names.join(", ")}) VALUES (${placeholders}) ${onConflict}`,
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

/**
 * 1 列の等値条件で、別の 1 列を更新する {@link SqlStatement} を生成する（列名は drizzle メタから解決）。
 *
 * 自己参照 FK を持つ表を一括削除する前に、参照列を `NULL` へ落として制約を外す用途に使う
 * （SQLite の外部キー検査は既定で即時なので、親行が子行より先に消えると失敗する）。
 * @param table - 対象の D1 テーブル。
 * @param setColumn - 更新する列（drizzle カラム）。
 * @param setValue - 設定する値。
 * @param whereColumn - WHERE に使う列（drizzle カラム）。
 * @param whereValue - 一致させる値。
 * @returns `UPDATE ... SET col = ? WHERE col = ?` 文。
 */
export function buildSetColumnWhere(
  table: SQLiteTable,
  setColumn: { name: string },
  setValue: SqlValue,
  whereColumn: { name: string },
  whereValue: SqlValue,
): SqlStatement {
  return {
    sql: `UPDATE ${getTableName(table)} SET ${setColumn.name} = ? WHERE ${whereColumn.name} = ?`,
    params: [setValue, whereValue],
  };
}
