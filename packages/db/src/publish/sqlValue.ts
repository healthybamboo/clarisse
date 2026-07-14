// publish（編集元 → D1）は wrangler d1 execute の SQL スクリプトで反映する。値はプレースホルダを
// 使わずインライン展開するため、扱える値種を絞り、エスケープを 1 箇所（sqlLiteral）に集約する。

/**
 * SQL に埋め込める値の種類（D1 の列に合わせて TEXT/INTEGER/REAL/NULL のみ）。
 */
export type SqlValue = string | number | null;

/**
 * 1 つの SQL 文（`?` プレースホルダ ＋ 位置パラメータ）。
 * @property sql - `?` を含む SQL 文（末尾セミコロン不要）。
 * @property params - `?` を左から順に埋める値。
 */
export interface SqlStatement {
  sql: string;
  params: SqlValue[];
}
