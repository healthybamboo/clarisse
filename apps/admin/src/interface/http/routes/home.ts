import { Hono } from "hono";
import type { HealthProbe } from "../../../infrastructure/mariadb/healthProbe.ts";
import { renderStatusPage } from "../views/statusPage.ts";

/**
 * `/` トップページ（編集元 MariaDB の死活を共有 UI で表示）。
 *
 * ハンドラは薄く: 死活確認を 1 回呼び、結果をビューに渡して描画するだけ。
 * @param health - 注入される {@link HealthProbe}。
 * @returns マウント可能な Hono ルータ。
 */
export function homeRoutes(health: HealthProbe): Hono {
  const app = new Hono();

  app.get("/", async (c) => {
    let dbOk = true;
    try {
      await health.database();
    } catch {
      dbOk = false;
    }
    return c.html(renderStatusPage(dbOk));
  });

  return app;
}
