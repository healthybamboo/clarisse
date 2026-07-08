// gateway = 永続化（@clarisse/db）への“入口”。ここだけが @clarisse/db を import し、
// ドメイン型を返す。UI/コンポーネントから DB を直接触らせないための層（BFF ではない）。

import { createReaderDb } from "@clarisse/db";
import type { Issue } from "@clarisse/domain";
import type { D1Database } from "@cloudflare/workers-types";

/**
 * イシューの読み取り gateway。
 */
export class IssueGateway {
  constructor(private readonly d1: D1Database) {}

  /**
   * 新しい順にイシューを取得する。
   * @param limit - 取得件数の上限（既定 50）。
   * @returns 新しい順の {@link Issue} 一覧。
   */
  listRecent(limit = 50): Promise<Issue[]> {
    return createReaderDb(this.d1).listIssues(limit);
  }
}
