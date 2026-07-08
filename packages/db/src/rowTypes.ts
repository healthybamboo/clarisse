// D1 の行型は Drizzle スキーマから派生する（手書きしない）。マッパー各ファイルが参照。
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import type { categories, issues } from "./schema/d1";

/**
 * D1 `issues` の SELECT 行型。
 */
export type IssueRow = InferSelectModel<typeof issues>;

/**
 * D1 `issues` の INSERT 値型。
 */
export type IssueInsert = InferInsertModel<typeof issues>;

/**
 * D1 `categories` の SELECT 行型。
 */
export type CategoryRow = InferSelectModel<typeof categories>;

/**
 * D1 `categories` の INSERT 値型。
 */
export type CategoryInsert = InferInsertModel<typeof categories>;
