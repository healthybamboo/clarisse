import { defineMiddleware } from "astro:middleware";
import { isBasicAuthorized } from "./server/auth/basicAuth";

/**
 * 全リクエストへ簡易 Basic 認証を課す Astro ミドルウェア。
 *
 * 期待値は environment スコープの secret `BASIC_AUTH`（`env.BASIC_AUTH`、`"user:pass"`）から
 * 解決する。未設定なら素通しする（初期セットアップ用）。判定は純粋関数
 * {@link isBasicAuthorized} に委譲する。
 * @param context - Astro のリクエストコンテキスト（`locals.runtime.env` に D1/secret を持つ）。
 * @param next - 後続ハンドラ。認証を通過したときのみ呼ぶ。
 * @returns 認証失敗時は `401` レスポンス、成功時は後続の描画結果。
 */
export const onRequest = defineMiddleware((context, next) => {
  const expected = context.locals.runtime?.env?.BASIC_AUTH;
  const authorization = context.request.headers.get("authorization");

  if (!isBasicAuthorized(authorization, expected)) {
    return new Response("Authentication required", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="clarisse", charset="UTF-8"' },
    });
  }
  return next();
});
