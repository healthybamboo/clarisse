import { Hono } from "hono";
import type { HealthProbe } from "../../../infrastructure/mariadb/healthProbe.ts";
import { renderPage } from "../views/render.tsx";
import { StatusPage } from "../views/StatusPage.tsx";

/**
 * `/` トップページ（編集元 MariaDB の死活を表示）。ハンドラは薄く: 死活を 1 回呼び React で描画する。
 * @param health - 注入される {@link HealthProbe}。
 * @returns マウント可能な Hono ルータ。
 */
export function homeRoutes(health: HealthProbe): Hono {
  const router = new Hono();

  router.get("/", async (c) => {
    let dbOk = true;
    try {
      await health.database();
    } catch {
      dbOk = false;
    }
    return c.html(renderPage("Admin", <StatusPage dbOk={dbOk} />));
  });

  return router;
}
