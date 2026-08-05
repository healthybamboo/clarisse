import { AdSlotKey } from "@clarisse/domain";
import { Hono } from "hono";
import type { GetAdSlotStats } from "../../../application/usecases/adSlot/getAdSlotStats.ts";
import type { GetAdSlots } from "../../../application/usecases/adSlot/getAdSlots.ts";
import type { UpdateAdSlot } from "../../../application/usecases/adSlot/updateAdSlot.ts";
import { formatError } from "../errorMessage.ts";
import { AdSlotInputSchema } from "../schemas/adSlotInput.schema.ts";
import { AdSlotsPage } from "../views/AdSlotsPage.tsx";
import { renderPage } from "../views/render.tsx";

/**
 * 広告枠のルート束が要求する依存。
 * @property getAdSlots 全枠の設定取得（未保存の枠も既定値で埋まる）。
 * @property updateAdSlot 保存＋配信。
 * @property getAdSlotStats 枠ごとの実績（クリック数・PV）。
 */
export interface AdRouteDeps {
  getAdSlots: GetAdSlots;
  updateAdSlot: UpdateAdSlot;
  getAdSlotStats: GetAdSlotStats;
}

/** 広告枠画面の外枠。 */
const ADS_PAGE = {
  title: "広告枠",
  nav: "ads",
  crumbs: <b>広告枠</b>,
} as const;

/**
 * `/settings/ads` を組み立てる（薄く: parse → ユースケース → 描画）。
 * @param deps - 注入される依存（{@link AdRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function adsRoutes(deps: AdRouteDeps): Hono {
  const router = new Hono();

  /**
   * 一覧を描画する。
   * @param flash - 操作結果メッセージ。
   * @param error - 失敗理由。
   * @returns 描画済み HTML。
   */
  const render = async (flash?: string, error?: string): Promise<string> => {
    const [slots, stats] = await Promise.all([
      deps.getAdSlots.execute(),
      deps.getAdSlotStats.execute(),
    ]);
    return renderPage(
      ADS_PAGE,
      <AdSlotsPage slots={slots} stats={stats} flash={flash} error={error} />,
    );
  };

  router.get("/settings/ads", async (c) =>
    c.html(await render(c.req.query("flash"), c.req.query("error"))),
  );

  router.post("/settings/ads/:key", async (c) => {
    const key = c.req.param("key") as AdSlotKey;
    if (!Object.values(AdSlotKey).includes(key)) {
      return c.html(await render(undefined, `不明な広告枠です: ${key}`), 400);
    }
    try {
      const input = AdSlotInputSchema.parse(await c.req.parseBody());
      await deps.updateAdSlot.execute({ key, ...input });
      return c.redirect("/settings/ads?flash=広告枠を保存して配信しました");
    } catch (error) {
      return c.html(await render(undefined, formatError(error)), 400);
    }
  });

  return router;
}
