import { defineMiddleware } from "astro:middleware";
import { isBasicAuthorized } from "./server/auth/basicAuth";
import { hasExplicitLocale, LOCALE_COOKIE, resolveLocale } from "./server/i18n/resolveLocale";

/** ロケール記憶 cookie の保持期間（秒）。1 年。 */
const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * 全リクエストへ簡易 Basic 認証を課す Astro ミドルウェア。
 *
 * 期待値は environment スコープの secret `BASIC_AUTH`（`env.BASIC_AUTH`、`"user:pass"`）から
 * 解決する。未設定なら素通しする（初期セットアップ用）。判定は純粋関数
 * {@link isBasicAuthorized} に委譲する。
 *
 * あわせて表示ロケールをここで 1 度だけ解決し（`?lang` > cookie > `Accept-Language` > 既定）、
 * `locals.locale` に載せる。`?lang` で明示選択されたときは {@link LOCALE_COOKIE} に記憶して、
 * ページ遷移後も選択が保たれるようにする。ロケールは cookie / Accept-Language で変わるので
 * `Vary` を添える。
 * @param context - Astro のリクエストコンテキスト（`locals.runtime.env` に D1/secret を持つ）。
 * @param next - 後続ハンドラ。認証を通過したときのみ呼ぶ。
 * @returns 認証失敗時は `401` レスポンス、成功時は後続の描画結果。
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const expected = context.locals.runtime?.env?.BASIC_AUTH;
  const authorization = context.request.headers.get("authorization");

  if (!isBasicAuthorized(authorization, expected)) {
    return new Response("Authentication required", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="clarisse", charset="UTF-8"' },
    });
  }

  const query = context.url.searchParams.get("lang");
  const locale = resolveLocale({
    query,
    cookie: context.cookies.get(LOCALE_COOKIE)?.value,
    acceptLanguage: context.request.headers.get("accept-language"),
  });
  context.locals.locale = locale;
  // 明示選択（?lang）だけを記憶する。ブラウザ推定（Accept-Language）は記憶しない。
  if (hasExplicitLocale(query)) {
    context.cookies.set(LOCALE_COOKIE, locale, {
      path: "/",
      maxAge: LOCALE_COOKIE_MAX_AGE,
      sameSite: "lax",
      httpOnly: false,
    });
  }

  const response = await next();
  response.headers.append("Vary", "Cookie, Accept-Language");
  return response;
});
