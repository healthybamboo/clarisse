import type { SqlValue } from "./sqlValue";

/**
 * {@link SqlValue} を SQLite の安全なリテラルへ変換する（wrangler インライン実行用）。
 *
 * 文字列はシングルクォートで囲み `'` を `''` にエスケープ、数値は有限数のみ、`null` は `NULL`。
 * パラメータ化できない wrangler 実行のための、集約された唯一のエスケープ点。
 * @param value - 埋め込む値。
 * @returns SQL リテラル文字列。
 * @throws {Error} 数値が有限でない場合（不正な埋め込みを防ぐ）。
 */
export function sqlLiteral(value: SqlValue): string {
  if (value === null) {
    return "NULL";
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error(`cannot inline non-finite number: ${value}`);
    }
    return String(value);
  }
  return `'${value.replace(/'/g, "''")}'`;
}
