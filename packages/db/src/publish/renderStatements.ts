import { sqlLiteral } from "./sqlLiteral";
import type { SqlStatement } from "./sqlValue";

/**
 * `?` プレースホルダ付きの 1 文へ、位置パラメータをリテラル展開して埋め込む。
 * @param statement - `?` を含む {@link SqlStatement}。
 * @returns パラメータを埋めた実行可能な SQL 文（末尾セミコロンなし）。
 * @throws {Error} `?` の数と params の数が一致しない場合。
 */
export function renderStatement(statement: SqlStatement): string {
  let index = 0;
  const sql = statement.sql.replace(/\?/g, () => {
    if (index >= statement.params.length) {
      throw new Error(`too few params for SQL: ${statement.sql}`);
    }
    const literal = sqlLiteral(statement.params[index] ?? null);
    index += 1;
    return literal;
  });
  if (index !== statement.params.length) {
    throw new Error(`too many params for SQL: ${statement.sql}`);
  }
  return sql;
}

/**
 * 複数の {@link SqlStatement} を wrangler d1 execute 用の 1 スクリプトへ描画する。
 *
 * 各文をリテラル展開し、セミコロン区切りで連結する（実行時は 1 バッチとして流す）。
 * @param statements - 反映する SQL 文の列（依存順に並べる）。
 * @returns セミコロン区切りの SQL スクリプト。
 */
export function renderInlineScript(statements: readonly SqlStatement[]): string {
  return statements.map((s) => `${renderStatement(s)};`).join("\n");
}
