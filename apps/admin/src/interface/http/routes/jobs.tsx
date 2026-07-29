import { Hono } from "hono";
import {
  type CancelGenerationJob,
  CancelJobOutcome,
} from "../../../application/usecases/generationJob/cancelGenerationJob.ts";
import type { GetGenerationJobDetail } from "../../../application/usecases/generationJob/getGenerationJobDetail.ts";
import type { GetGenerationJobs } from "../../../application/usecases/generationJob/getGenerationJobs.ts";
import { JobDetailPage } from "../views/JobDetailPage.tsx";
import { JobsListPage } from "../views/JobsListPage.tsx";
import { renderPage } from "../views/render.tsx";

/**
 * 生成ジョブ画面のルート束が要求するユースケース。
 * @property getGenerationJobs 直近のバックグラウンド生成ジョブの取得。
 * @property getGenerationJobDetail ジョブ 1 件と、そのジョブが作った記事の取得。
 * @property cancelGenerationJob 積まれた／実行中のジョブの中止。
 */
export interface JobRouteDeps {
  getGenerationJobs: GetGenerationJobs;
  getGenerationJobDetail: GetGenerationJobDetail;
  cancelGenerationJob: CancelGenerationJob;
}

/** 中止の結果ごとに画面へ返す文言。 */
const CANCEL_FLASH: Readonly<Record<CancelJobOutcome, string>> = {
  [CancelJobOutcome.Cancelled]: "ジョブを中止しました",
  [CancelJobOutcome.AlreadyFinished]: "このジョブは既に終わっているため中止できません",
  [CancelJobOutcome.NotFound]: "ジョブが見つかりません",
};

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

  router.get("/jobs/:id", async (c) => {
    const detail = await deps.getGenerationJobDetail.execute(c.req.param("id"));
    if (!detail) return c.notFound();
    return c.html(
      renderPage(
        {
          title: "生成ジョブ",
          nav: "jobs",
          crumbs: (
            <>
              <a href="/jobs">生成ジョブ</a> <span>/</span> <b>詳細</b>
            </>
          ),
        },
        <JobDetailPage detail={detail} />,
      ),
    );
  });

  router.post("/jobs/:id/cancel", async (c) => {
    const outcome = await deps.cancelGenerationJob.execute(c.req.param("id"));
    const message = encodeURIComponent(CANCEL_FLASH[outcome]);
    const key = outcome === CancelJobOutcome.Cancelled ? "flash" : "error";
    return c.redirect(`/jobs?${key}=${message}`);
  });

  return router;
}
