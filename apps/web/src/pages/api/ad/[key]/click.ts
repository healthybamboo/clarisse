import { countAdClick, createReaderDb } from "@clarisse/db";
import type { AdSlotKey } from "@clarisse/domain";
import type { APIRoute } from "astro";
import { fetchAdSlots } from "../../../../server/gateways/adSlot.gateway";

export const prerender = false;

/**
 * GET /api/ad/:key/click — 直販広告のクリックを数えてから広告主のページへ送る。
 *
 * **遷移先は枠設定から引く**。クエリで受け取ると、任意の URL へ飛ばせるオープンリダイレクタに
 * なってしまう（迷惑メールの踏み台にされる）。設定に無い枠・直販でない枠は 404 にする。
 *
 * 計測に失敗しても**遷移は止めない**——数えられないより、広告主のリンクへ飛べない方が損害が
 * 大きい。カウンタは日別 upsert（クリックは表示に比べ桁違いに少ないので書き込み量は問題ない）。
 */
export const GET: APIRoute = async ({ params, locals }) => {
  const key = params.key as AdSlotKey | undefined;
  if (!key) return new Response("Not found", { status: 404 });

  const slots = await fetchAdSlots(locals.runtime.env.DB);
  const slot = slots.get(key);
  const creative = slot?.servesDirect() ? slot.creative : null;
  if (!creative) return new Response("Not found", { status: 404 });

  try {
    const day = new Date().toISOString().slice(0, 10);
    await countAdClick(createReaderDb(locals.runtime.env.DB), key, day);
  } catch {
    // 数えられなくても遷移は通す。
  }
  return new Response(null, {
    status: 302,
    // 広告のクリックは記録に残す意味が薄く、戻るボタンの邪魔になるので恒久リダイレクトにしない。
    headers: { location: creative.linkUrl, "cache-control": "no-store" },
  });
};
