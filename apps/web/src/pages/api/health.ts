import type { APIRoute } from "astro";
import { loadHomeData } from "../../server/loaders/home.loader";

export const prerender = false;

// GET /api/health — D1 疎通を型付き read（@clarisse/db）で確認する軽量チェック。
export const GET: APIRoute = async ({ locals }) => {
  const { dbOk, error, issues } = await loadHomeData(locals.runtime.env.DB);
  const body = dbOk
    ? { service: "clarisse-web", d1: "ok", issues: issues.length }
    : { service: "clarisse-web", d1: "error", message: error };
  return new Response(JSON.stringify(body, null, 2), {
    status: dbOk ? 200 : 503,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
};
