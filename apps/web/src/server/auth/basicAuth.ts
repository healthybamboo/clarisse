// リーダーの初期セットアップ用 Basic 認証ゲート。純粋関数として切り出し、
// Astro の middleware（src/middleware.ts）が呼ぶ。env ごとの値は
// environment スコープの secret（BASIC_AUTH）から解決する（prod/staging で分離）。

/**
 * `Authorization` ヘッダが期待する Basic 認証情報に一致するか判定する。
 *
 * `expected` が未設定/空文字なら認証を課さず常に許可する（初期セットアップ時の素通し）。
 * `expected` は `"user:pass"` 形式。ヘッダは `Basic <base64("user:pass")>` を想定し、
 * デコード結果を単純比較する（初期の簡易ゲートであり定数時間比較は行わない）。
 * @param authorizationHeader - リクエストの `Authorization` ヘッダ値。無ければ `null`。
 * @param expected - 期待する `"user:pass"`。未設定/空なら認証不要。
 * @returns 通過してよければ `true`、拒否すべきなら `false`。
 */
export function isBasicAuthorized(
  authorizationHeader: string | null,
  expected: string | undefined,
): boolean {
  if (!expected) return true;
  if (!authorizationHeader) return false;

  const [scheme, encoded] = authorizationHeader.split(" ");
  if (scheme !== "Basic" || !encoded) return false;

  let decoded: string;
  try {
    decoded = atob(encoded);
  } catch {
    return false;
  }
  return decoded === expected;
}
