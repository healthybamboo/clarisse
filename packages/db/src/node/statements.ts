// D1 publish 用に Drizzle のクエリビルダで upsert 文（{sql, params}）を組み立てる。
// node サブパス内部（wranglerD1Publisher が使用）。Workers 側からは import されない。

import type { PublishPayload } from "@clarisse/domain";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { categoryInsertMapper } from "../mapper/categoryInsertMapper";
import { issueInsertMapper } from "../mapper/issueInsertMapper";
import { categories, issues } from "../schema/d1";

/**
 * パラメータ化された 1 文（`?` プレースホルダ + バインド値）。
 */
export interface SqlStatement {
  sql: string;
  params: unknown[];
}

// 実行はせず .toSQL() で文を組み立てるためだけの drizzle インスタンス（呼ばれない proxy）。
const builder = drizzle(async () => ({ rows: [] }), {
  schema: { issues, categories },
});

/**
 * カテゴリ→イシューの順に upsert 文（パラメータ化）を組み立てる。
 * @param input - 公開するペイロード（{@link PublishPayload}）。
 * @returns 実行順に並んだ {@link SqlStatement} 配列。
 */
export function buildPublishStatements(input: PublishPayload): SqlStatement[] {
  const statements: SqlStatement[] = [];

  for (const category of input.categories) {
    const value = categoryInsertMapper.map(category);
    const { id: _id, ...rest } = value;
    statements.push(
      builder
        .insert(categories)
        .values(value)
        .onConflictDoUpdate({ target: categories.id, set: rest })
        .toSQL(),
    );
  }

  for (const issue of input.issues) {
    const value = issueInsertMapper.map(issue);
    const { id: _id, ...rest } = value;
    statements.push(
      builder
        .insert(issues)
        .values(value)
        .onConflictDoUpdate({ target: issues.id, set: rest })
        .toSQL(),
    );
  }

  return statements;
}
