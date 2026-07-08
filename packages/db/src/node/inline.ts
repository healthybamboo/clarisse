// wrangler d1 execute --file はパラメータ束縛不可なので、Drizzle が生成した {sql, params} を
// この“唯一の場所”でリテラルへ展開する（散在した手書きエスケープを作らないための集約）。
import type { SqlStatement } from "./statements";

/**
 * SQLite のリテラルへ安全に変換する。
 * @param value - 文字列 / 数値 / 真偽 / null。
 * @returns SQLite リテラル文字列（文字列はシングルクォートをエスケープ）。
 * @throws サポート外の型（object 等）が来たら Error。
 */
export function toSqliteLiteral(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`non-finite number: ${value}`);
    return String(value);
  }
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "string") return `'${value.replace(/'/g, "''")}'`;
  throw new Error(`unsupported SQL literal type: ${typeof value}`);
}

/**
 * パラメータ化された 1 文を、? を値で置換したリテラル SQL に展開する。
 * @param statement - {@link SqlStatement}。
 * @returns 実行可能なリテラル SQL（末尾セミコロンは付けない）。
 * @throws ? の数と params の数が一致しない場合。
 */
export function renderInlineStatement(statement: SqlStatement): string {
  const { sql, params } = statement;
  let i = 0;
  const out = sql.replace(/\?/g, () => {
    if (i >= params.length) throw new Error("more ? placeholders than params");
    return toSqliteLiteral(params[i++]);
  });
  if (i !== params.length) throw new Error("more params than ? placeholders");
  return out;
}

/**
 * 複数文を 1 トランザクションのリテラル SQL スクリプトへ展開する。
 * @param statements - 実行順の {@link SqlStatement} 配列。
 * @returns BEGIN…COMMIT で括ったスクリプト文字列。
 */
export function renderInlineScript(statements: SqlStatement[]): string {
  const body = statements.map((s) => `${renderInlineStatement(s)};`).join("\n");
  return `BEGIN TRANSACTION;\n${body}\nCOMMIT;`;
}
