import { Hono } from "hono";
import type { GetGenerationJobs } from "../../../application/usecases/generationJob/getGenerationJobs.ts";
import { JobsListPage } from "../views/JobsListPage.tsx";
import { renderPage } from "../views/render.tsx";

/**
 * 生成ジョブ画面のルート束が要求するユースケース。
 * @property getGenerationJobs 直近のバックグラウンド生成ジョブの取得。
 */
export interface JobRouteDeps {
  getGenerationJobs: GetGenerationJobs;
}

/** ジョブ一覧画面の外枠（パンくず・現在地）。 */
const LIST_PAGE = { title: "生成ジョブ", nav: "jobs", crumbs: <b>生成ジョブ</b> } as const;

/**
 * バックグラウンド生成ジョブの UI ルータを組み立てる（薄く: ユースケース 1 つ → React 描画）。
 * @param deps - 注入されるユースケース（{@link JobRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function jobsRoutes(deps: JobRouteDeps): Hono {
  const router = new Hono();

  router.get("/jobs", async (c) => {
    const jobs = await deps.getGenerationJobs.execute();
    return c.html(
      renderPage(
        LIST_PAGE,
        <JobsListPage jobs={jobs} flash={c.req.query("flash")} error={c.req.query("error")} />,
      ),
    );
  });

  return router;
}
