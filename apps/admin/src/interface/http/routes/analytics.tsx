import { Hono } from "hono";
import type { AnalyticsConfig } from "../../../infrastructure/config/types.ts";
import { AnalyticsUnavailablePage } from "../views/AnalyticsUnavailablePage.tsx";
import { renderPage } from "../views/render.tsx";

/** Cloudflare ダッシュボードの基底 URL。 */
const DASHBOARD_BASE = "https://dash.cloudflare.com";

/**
 * アナリティクスのルート束が要求する依存。
 * @property analytics Web Analytics の設定。未設定なら `null`（案内だけ出す）。
 * @property readerBaseUrl この admin が見ている reader の基底 URL。どのホストの数字を見るべきかの案内に使う。
 */
export interface AnalyticsRouteDeps {
  analytics: AnalyticsConfig | null;
  readerBaseUrl: string | null;
}

/**
 * `/analytics` を組み立てる。
 *
 * **画面は持たず、Cloudflare のダッシュボードへ送るだけ**。閲覧数の実物は Cloudflare が持っていて、
 * admin 側に同じものを作り直しても二重管理になる（ランキングに使うぶんだけ API で引いている）。
 *
 * 未設定のときだけ、何が足りないかを説明する画面を出す（押しても何も起きない導線にしない）。
 * @param deps - 注入される依存（{@link AnalyticsRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function analyticsRoutes(deps: AnalyticsRouteDeps): Hono {
  const router = new Hono();

  router.get("/analytics", (c) => {
    if (deps.analytics === null) {
      return c.html(
        renderPage(
          {
            title: "アナリティクス",
            nav: "analytics",
            crumbs: <b>アナリティクス</b>,
          },
          <AnalyticsUnavailablePage />,
        ),
        503,
      );
    }
    return c.redirect(`${DASHBOARD_BASE}/${deps.analytics.accountId}/web-analytics`);
  });

  return router;
}
