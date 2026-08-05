import type { APIRoute } from "astro";
import { renderAdsTxt } from "../server/loaders/adsTxt";

export const prerender = false;

/**
 * GET /ads.txt — 広告枠を売ってよい事業者を宣言する（IAB の ads.txt）。
 *
 * 置いていないと、なりすまし在庫と区別が付かず買い手に敬遠される（＝収益が落ちる）。
 * 発行元 ID が未設定なら**空で返す**（404 にしない）。空の ads.txt は「宣言なし」を意味し、
 * 404 と同じ扱いになるが、クローラに毎回エラーを返さずに済む。
 */
export const GET: APIRoute = ({ locals }) => {
  const client = locals.runtime?.env?.ADSENSE_CLIENT ?? null;
  return new Response(renderAdsTxt(client), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
};
