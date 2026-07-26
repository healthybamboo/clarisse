// AI プロバイダ呼び出しの失敗を調査するための計測。生の "Error" しか見えないと原因が分からないので、
// SDK エラーから status・request_id・全 rate-limit ヘッダ・ボディを取り出してサーバログに落とす。

/**
 * ヘッダ（`Headers` でもプレーンなオブジェクトでも）を素の record に正規化する。
 * @param headers - SDK エラーに付随するヘッダ。
 * @returns ヘッダ名→値の record。取り出せなければ空。
 */
function headersToRecord(headers: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (headers === null || typeof headers !== "object") return out;
  const entries = (headers as { entries?: unknown }).entries;
  if (typeof entries === "function") {
    for (const [key, value] of (entries as () => Iterable<[string, string]>).call(headers)) {
      out[key] = value;
    }
    return out;
  }
  for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

/**
 * ヘッダから rate-limit 系（`retry-after` と `anthropic-ratelimit-*`）だけ抜き出す。
 * @param headers - ヘッダ record。
 * @returns rate-limit 系ヘッダだけの record。
 */
function rateLimitHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    const lower = key.toLowerCase();
    if (lower === "retry-after" || lower.startsWith("anthropic-ratelimit")) out[lower] = value;
  }
  return out;
}

/**
 * AI 呼び出しの失敗を、原因調査に足るだけの情報でサーバログへ落とす（そのまま rethrow する前提）。
 *
 * status・message・request_id・ボディ・rate-limit ヘッダを出す。429 で `retry-after` が付くか
 * （＝標準 API 枠か別 throttle か）などをこのログで切り分ける。
 * @param context - 呼び出し元の識別子（例 `trend-discover`）。
 * @param error - 送出されたエラー。
 */
export function logAiCallError(context: string, error: unknown): void {
  const e = error as {
    name?: unknown;
    status?: unknown;
    message?: unknown;
    request_id?: unknown;
    error?: unknown;
    headers?: unknown;
  };
  const headers = headersToRecord(e.headers);
  const detail = {
    name: typeof e.name === "string" ? e.name : undefined,
    status: e.status,
    message: typeof e.message === "string" ? e.message : undefined,
    requestId: e.request_id,
    body: e.error,
    rateLimit: rateLimitHeaders(headers),
  };
  console.error(`[ai:${context}] call failed:`, JSON.stringify(detail));
}
