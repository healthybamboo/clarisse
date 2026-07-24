import { Hono } from "hono";
import type { HealthProbe } from "../../infrastructure/mariadb/healthProbe.ts";
import { type CategoryRouteDeps, categoriesRoutes } from "./routes/categories.tsx";
import { healthRoutes } from "./routes/health.ts";
import { type HomeRouteDeps, homeRoutes } from "./routes/home.tsx";
import { type IssueRouteDeps, issuesRoutes } from "./routes/issues.tsx";
import { type OpinionMapRouteDeps, opinionMapsRoutes } from "./routes/opinionMaps.tsx";
import { type OutletRouteDeps, outletsRoutes } from "./routes/outlets.tsx";
import { type RegionRouteDeps, regionsRoutes } from "./routes/regions.tsx";
import { type SettingsRouteDeps, settingsRoutes } from "./routes/settings.tsx";

/**
 * サーバ組み立てに必要な依存（すべて composition root から注入）。
 * @property health 死活確認。
 * @property home ダッシュボードが要求する依存束。
 * @property issues Issue オーサリングのユースケース束。
 * @property opinionMaps 意見マップ オーサリング/生成のユースケース束。
 * @property outlets Outlet（媒体マスタ）オーサリングのユースケース束。
 * @property regions Region（配信国/地域）オーサリングのユースケース束。
 * @property settings 設定画面（AI）のユースケース束。
 * @property categories Category（記事カテゴリ）オーサリングのユースケース束。
 */
export interface ServerDeps {
  health: HealthProbe;
  home: HomeRouteDeps;
  issues: IssueRouteDeps;
  opinionMaps: OpinionMapRouteDeps;
  outlets: OutletRouteDeps;
  regions: RegionRouteDeps;
  settings: SettingsRouteDeps;
  categories: CategoryRouteDeps;
}

/**
 * ルートを配線した Hono アプリを組み立てる（自身は I/O しない）。
 *
 * ダッシュボード（`/`）・死活（`/health`）・Issue オーサリング（`/issues*`）・媒体マスタ
 * （`/outlets*`）・リージョン（`/regions*`）・カテゴリ（`/categories*`）を配線する。
 * @param deps - 注入される依存。
 * @returns 起動可能な Hono アプリ。
 */
export function createServer(deps: ServerDeps): Hono {
  const app = new Hono();
  app.route("/", homeRoutes(deps.home));
  app.route("/", healthRoutes(deps.health));
  app.route("/", issuesRoutes(deps.issues));
  app.route("/", opinionMapsRoutes(deps.opinionMaps));
  app.route("/", outletsRoutes(deps.outlets));
  app.route("/", regionsRoutes(deps.regions));
  app.route("/", settingsRoutes(deps.settings));
  app.route("/", categoriesRoutes(deps.categories));
  return app;
}
