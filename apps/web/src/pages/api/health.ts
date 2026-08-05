import type { APIRoute } from "astro";
import { loadHomeData } from "../../server/loaders/home.loader";

export const prerender = false;

// GET /api/health — D1 疎通を確認する軽量チェック。
//
// **成否は `error` で判定する。** 以前は `HomeData` に存在しない `dbOk` を参照していたため常に
// `undefined`（＝偽）になり、D1 が正常でも必ず 503 を返していた。apps/web が型検査の対象外
// だったので気づけなかった。
export const GET: APIRoute = async ({ locals }) => {
  const { error } = await loadHomeData(locals.runtime.env.DB);
  const dbOk = error === null;
  const body = dbOk
    ? { service: "clarisse-web", d1: "ok" }
    : { service: "clarisse-web", d1: "error", message: error };
  return new Response(JSON.stringify(body, null, 2), {
    status: dbOk ? 200 : 503,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
};
