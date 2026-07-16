import { Hono } from "hono";
import type { HealthProbe } from "../../infrastructure/mariadb/healthProbe.ts";
import { healthRoutes } from "./routes/health.ts";
import { homeRoutes } from "./routes/home.tsx";
import { type IssueRouteDeps, issuesRoutes } from "./routes/issues.tsx";
import { type OutletRouteDeps, outletsRoutes } from "./routes/outlets.tsx";

/**
 * サーバ組み立てに必要な依存（すべて composition root から注入）。
 * @property health 死活確認。
 * @property issues Issue オーサリングのユースケース束。
 * @property outlets Outlet（媒体マスタ）オーサリングのユースケース束。
 */
export interface ServerDeps {
  health: HealthProbe;
  issues: IssueRouteDeps;
  outlets: OutletRouteDeps;
}

/**
 * ルートを配線した Hono アプリを組み立てる（自身は I/O しない）。
 *
 * トップ（`/`）・死活（`/health`）・Issue オーサリング（`/issues*`）・媒体マスタ（`/outlets*`）を配線する。
 * @param deps - 注入される依存。
 * @returns 起動可能な Hono アプリ。
 */
export function createServer(deps: ServerDeps): Hono {
  const app = new Hono();
  app.route("/", homeRoutes(deps.health));
  app.route("/", healthRoutes(deps.health));
  app.route("/", issuesRoutes(deps.issues));
  app.route("/", outletsRoutes(deps.outlets));
  return app;
}
