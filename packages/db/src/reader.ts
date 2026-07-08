// reader（Cloudflare Workers）側の型付き読み取り。Drizzle の D1 ドライバを使い、
// ドメイン型で返す。SQL は書かない。

import type { Issue } from "@clarisse/domain";
import type { D1Database } from "@cloudflare/workers-types";
import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { issueMapper } from "./mapper/issueMapper";
import { issues } from "./schema/d1";

const schema = { issues };

/**
 * reader が使う型付き読み取り API。
 */
export interface ReaderDb {
  /**
   * 新しい順にイシューを取得する。
   * @param limit - 取得件数の上限（既定 50）。
   * @returns 新しい順の {@link Issue} 一覧。
   */
  listIssues(limit?: number): Promise<Issue[]>;
  /**
   * slug で 1 件取得する。
   * @param slug - 取得するイシューの slug。
   * @returns 見つかった {@link Issue}。無ければ `null`。
   */
  getIssueBySlug(slug: string): Promise<Issue | null>;
}

/**
 * D1 バインディングから reader 用の読み取り API を作る。
 * @param d1 - Workers の D1 バインディング（`env.DB`）。
 * @returns ドメイン型を返す {@link ReaderDb}。
 */
export function createReaderDb(d1: D1Database): ReaderDb {
  const db = drizzle(d1, { schema });
  return {
    async listIssues(limit = 50): Promise<Issue[]> {
      const rows = await db.select().from(issues).orderBy(desc(issues.publishedAt)).limit(limit);
      return rows.map((r) => issueMapper.map(r));
    },
    async getIssueBySlug(slug: string): Promise<Issue | null> {
      const row = await db.select().from(issues).where(eq(issues.slug, slug)).get();
      return row ? issueMapper.map(row) : null;
    },
  };
}
