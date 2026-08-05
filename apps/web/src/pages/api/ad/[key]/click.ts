import type { AdSlotKey } from "@clarisse/domain";
import type { APIRoute } from "astro";
import { recordAdClick } from "../../../../server/adMetrics";
import { fetchAdSlots } from "../../../../server/gateways/adSlot.gateway";

export const prerender = false;

/**
 * GET /api/ad/:key/click — 直販広告のクリックを数えてから広告主のページへ送る。
 *
 * **遷移先は枠設定から引く**。クエリで受け取ると、任意の URL へ飛ばせるオープンリダイレクタに
 * なってしまう（迷惑メールの踏み台にされる）。設定に無い枠・直販でない枠は 404 にする。
 *
 * 計測は Workers Analytics Engine に書く。**`writeDataPoint` は await しない**ので、広告主の
 * ページへ着くまでの時間に計測のラウンドトリップが乗らない（D1 に書いていたときは乗っていた）。
 */
export const GET: APIRoute = async ({ params, locals }) => {
  const key = params.key as AdSlotKey | undefined;
  if (!key) return new Response("Not found", { status: 404 });

  const slots = await fetchAdSlots(locals.runtime.env.DB);
  const slot = slots.get(key);
  const creative = slot?.servesDirect() ? slot.creative : null;
  if (!creative) return new Response("Not found", { status: 404 });

  recordAdClick(locals.runtime.env.AE, key, creative.advertiser);
  return new Response(null, {
    status: 302,
    // 広告のクリックは記録に残す意味が薄く、戻るボタンの邪魔になるので恒久リダイレクトにしない。
    headers: { location: creative.linkUrl, "cache-control": "no-store" },
  });
};
