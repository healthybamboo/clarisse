// loader = ページ用にデータを束ねる。ページはこれを呼ぶだけ。
// 本 PR は環境セットアップにスコープを絞るため、D1 への疎通確認（SELECT 1）だけを行う。
import type { D1Database } from "@cloudflare/workers-types";

/**
 * トップページの表示に必要なデータ。
 * @property dbOk D1 に到達できたか。
 * @property error 到達不能などのエラー文（無ければ `null`）。
 */
export interface HomeData {
  dbOk: boolean;
  error: string | null;
}

/**
 * D1 への疎通を確認する。到達不能などの例外は握って `error` に載せる。
 * @param d1 - Workers の D1 バインディング（`env.DB`）。
 * @returns 接続状態・エラーを含む {@link HomeData}。
 */
export async function loadHomeData(d1: D1Database): Promise<HomeData> {
  try {
    await d1.prepare("SELECT 1").first();
    return { dbOk: true, error: null };
  } catch (err) {
    return { dbOk: false, error: err instanceof Error ? err.message : String(err) };
  }
}
