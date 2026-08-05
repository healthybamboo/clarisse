import { Hono } from "hono";
import type { BasicAuthGuard } from "../../infrastructure/crypto/basicAuthGuard.ts";
import type { HealthProbe } from "../../infrastructure/mariadb/healthProbe.ts";
import { basicAuth } from "./basicAuth.ts";
import { type AdRouteDeps, adsRoutes } from "./routes/ads.tsx";
import { type AnalyticsRouteDeps, analyticsRoutes } from "./routes/analytics.tsx";
import { type CategoryRouteDeps, categoriesRoutes } from "./routes/categories.tsx";
import { type EventRouteDeps, eventsRoutes } from "./routes/events.tsx";
import { healthRoutes } from "./routes/health.ts";
import { type HomeRouteDeps, homeRoutes } from "./routes/home.tsx";
import { type ImageRouteDeps, imageRoutes } from "./routes/images.tsx";
import { type IssueRouteDeps, issuesRoutes } from "./routes/issues.tsx";
import { type JobRouteDeps, jobsRoutes } from "./routes/jobs.tsx";
import { type OutletRouteDeps, outletsRoutes } from "./routes/outlets.tsx";
import { type PipelineRouteDeps, pipelineRoutes } from "./routes/pipeline.tsx";
import { type RegionRouteDeps, regionsRoutes } from "./routes/regions.tsx";
import { type ScheduleRouteDeps, scheduleRoutes } from "./routes/schedule.tsx";
import { type SettingsRouteDeps, settingsRoutes } from "./routes/settings.tsx";

/**
 * サーバ組み立てに必要な依存（すべて composition root から注入）。
 * @property health 死活確認。
 * @property home ダッシュボードが要求する依存束。
 * @property issues Issue オーサリングのユースケース束（意見マップの生成/配信も含む）。
 * @property jobs バックグラウンド生成ジョブ画面のユースケース束。
 * @property events 事象中心の編集（issue を作らない編集セッション）のユースケース束。
 * @property outlets Outlet（媒体マスタ）オーサリングのユースケース束。
 * @property images 画像一覧のルート束。
 * @property regions Region（配信国/地域）オーサリングのユースケース束。
 * @property settings 設定画面（AI・通知）のユースケース束。
 * @property schedule 定期生成のスケジュール設定と、ティッカーの起動口の依存束。
 * @property categories Category（記事カテゴリ）オーサリングのユースケース束。
 * @property basicAuthGuard 管理画面の Basic 認証。未設定なら素通しする。
 * @property analytics アナリティクスの遷移先を解決する依存束。
 * @property ads 広告枠のユースケース束。
 */
export interface ServerDeps {
  health: HealthProbe;
  home: HomeRouteDeps;
  issues: IssueRouteDeps;
  jobs: JobRouteDeps;
  events: EventRouteDeps;
  outlets: OutletRouteDeps;
  images: ImageRouteDeps;
  regions: RegionRouteDeps;
  settings: SettingsRouteDeps;
  schedule: ScheduleRouteDeps;
  pipeline: PipelineRouteDeps;
  categories: CategoryRouteDeps;
  basicAuthGuard: BasicAuthGuard;
  analytics: AnalyticsRouteDeps;
  ads: AdRouteDeps;
}

/**
 * ルートを配線した Hono アプリを組み立てる（自身は I/O しない）。
 *
 * ダッシュボード（`/`）・死活（`/health`）・Issue オーサリング（`/issues*`）・バックグラウンド
 * 生成ジョブ（`/jobs`）・事象中心の編集
 * （`/events*`）・媒体マスタ
 * （`/outlets*`）・リージョン（`/regions*`）・カテゴリ（`/categories*`）・定期生成
 * （`/settings/schedule` と、ティッカーの起動口 `/internal/schedule/tick`）を配線する。
 * @param deps - 注入される依存。
 * @returns 起動可能な Hono アプリ。
 */
export function createServer(deps: ServerDeps): Hono {
  const app = new Hono();
  // 認証はルートを 1 つも配線する前に置く（後から足すと、先に載せたルートを守り忘れる）。
  app.use("*", basicAuth(deps.basicAuthGuard));
  app.route("/", homeRoutes(deps.home));
  app.route("/", healthRoutes(deps.health));
  app.route("/", issuesRoutes(deps.issues));
  app.route("/", jobsRoutes(deps.jobs));
  app.route("/", eventsRoutes(deps.events));
  app.route("/", outletsRoutes(deps.outlets));
  app.route("/", imageRoutes(deps.images));
  app.route("/", regionsRoutes(deps.regions));
  app.route("/", settingsRoutes(deps.settings));
  app.route("/", scheduleRoutes(deps.schedule));
  app.route("/", pipelineRoutes(deps.pipeline));
  app.route("/", categoriesRoutes(deps.categories));
  app.route("/", analyticsRoutes(deps.analytics));
  app.route("/", adsRoutes(deps.ads));
  return app;
}
