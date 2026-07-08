// loader = ページ用にデータを束ねる（gateway を呼ぶ）。ページはこれを呼ぶだけ。

import type { Issue } from "@clarisse/domain";
import type { D1Database } from "@cloudflare/workers-types";
import { IssueGateway } from "../gateways/issue.gateway.ts";

/**
 * トップページの表示に必要なデータ。
 * @property dbOk D1 に到達できたか。
 * @property error 到達不能などのエラー文（無ければ `null`）。
 * @property issues 表示するイシュー一覧。
 */
export interface HomeData {
  dbOk: boolean;
  error: string | null;
  issues: Issue[];
}

/**
 * トップページのデータを読む。D1 到達不能などの例外は握って `error` に載せる。
 * @param d1 - Workers の D1 バインディング（`env.DB`）。
 * @returns 接続状態・エラー・イシュー一覧を含む {@link HomeData}。
 */
export async function loadHomeData(d1: D1Database): Promise<HomeData> {
  try {
    const issues = await new IssueGateway(d1).listRecent();
    return { dbOk: true, error: null, issues };
  } catch (err) {
    return { dbOk: false, error: err instanceof Error ? err.message : String(err), issues: [] };
  }
}
