import { Hono } from "hono";
import type { HealthProbe } from "../../../infrastructure/mariadb/healthProbe.ts";

/**
 * `/health` エンドポイント（MariaDB 死活確認）。
 * @param health - 注入される {@link HealthProbe}。
 * @returns マウント可能な Hono ルータ。
 */
export function healthRoutes(health: HealthProbe): Hono {
  const router = new Hono();

  router.get("/health", async (c) => {
    try {
      await health.database();
      return c.json({ service: "clarisse-admin", mariadb: "ok" });
    } catch (err) {
      return c.json({ service: "clarisse-admin", mariadb: "error", message: String(err) }, 503);
    }
  });

  return router;
}
