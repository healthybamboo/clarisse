import { Hono } from "hono";
import type { GetCategories } from "../../../application/usecases/category/getCategories.ts";
import { countDraftIssues } from "../../../application/usecases/issue/draftIssueCount.ts";
import type { GetIssues } from "../../../application/usecases/issue/getIssues.ts";
import type { GetOutlets } from "../../../application/usecases/outlet/getOutlets.ts";
import type { GetRegions } from "../../../application/usecases/region/getRegions.ts";
import type { HealthProbe } from "../../../infrastructure/mariadb/healthProbe.ts";
import { DashboardPage } from "../views/DashboardPage.tsx";
import { renderPage } from "../views/render.tsx";

/**
 * ダッシュボードのルート束が要求する依存。
 * @property health 編集元（MariaDB）の死活確認。
 * @property getIssues イシュー全件（件数集計と直近一覧に使う）。
 * @property getCategories カテゴリ全件。
 * @property getOutlets 媒体全件。
 * @property getRegions リージョン全件。
 */
export interface HomeRouteDeps {
  health: HealthProbe;
  getIssues: GetIssues;
  getCategories: GetCategories;
  getOutlets: GetOutlets;
  getRegions: GetRegions;
}

/**
 * `/` ダッシュボード。ハンドラは薄く: 各ユースケースを 1 回ずつ呼び React で描画する。
 * @param deps - 注入される依存（{@link HomeRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function homeRoutes(deps: HomeRouteDeps): Hono {
  const router = new Hono();

  router.get("/", async (c) => {
    let dbOk = true;
    try {
      await deps.health.database();
    } catch {
      dbOk = false;
    }

    const [issues, categories, outlets, regions] = await Promise.all([
      deps.getIssues.execute(),
      deps.getCategories.execute(),
      deps.getOutlets.execute(),
      deps.getRegions.execute(),
    ]);

    return c.html(
      renderPage(
        {
          title: "ダッシュボード",
          nav: "dashboard",
          crumbs: <b>ダッシュボード</b>,
          draftCount: countDraftIssues(issues),
        },
        <DashboardPage
          issues={issues}
          categories={categories}
          outletCount={outlets.length}
          regionCount={regions.length}
          dbOk={dbOk}
        />,
      ),
    );
  });

  return router;
}
