import { Hono } from "hono";
import type { GetPipelineSettings } from "../../../application/usecases/pipeline/getPipelineSettings.ts";
import type { UpdatePipelineSettings } from "../../../application/usecases/pipeline/updatePipelineSettings.ts";
import { formatError } from "../errorMessage.ts";
import { PipelineInputSchema } from "../schemas/pipelineInput.schema.ts";
import { PipelineSettingsPage } from "../views/PipelineSettingsPage.tsx";
import { renderPage } from "../views/render.tsx";

/**
 * 自動運用設定のルート束が要求する依存。
 * @property getPipelineSettings いまの設定の取得。
 * @property updatePipelineSettings 設定の保存。
 */
export interface PipelineRouteDeps {
  getPipelineSettings: GetPipelineSettings;
  updatePipelineSettings: UpdatePipelineSettings;
}

/** 自動運用設定画面の外枠（パンくず・現在地）。 */
const PIPELINE_PAGE = {
  title: "自動運用",
  nav: "pipeline",
  crumbs: <b>自動運用</b>,
} as const;

/**
 * 自動運用（審査と自動公開）の設定ルータを組み立てる（薄く: parse → ユースケース 1 つ → 描画）。
 * @param deps - 注入される依存（{@link PipelineRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function pipelineRoutes(deps: PipelineRouteDeps): Hono {
  const router = new Hono();

  router.get("/settings/pipeline", async (c) => {
    const settings = await deps.getPipelineSettings.execute();
    return c.html(
      renderPage(
        PIPELINE_PAGE,
        <PipelineSettingsPage
          settings={settings}
          flash={c.req.query("flash")}
          error={c.req.query("error")}
        />,
      ),
    );
  });

  router.post("/settings/pipeline", async (c) => {
    try {
      const command = PipelineInputSchema.parse(await c.req.parseBody());
      const saved = await deps.updatePipelineSettings.execute(command);
      const flash = saved.autoPublish
        ? `保存しました（${saved.passingScore} 点以上を自動公開します）`
        : "保存しました（自動公開は行いません）";
      return c.redirect(`/settings/pipeline?flash=${encodeURIComponent(flash)}`);
    } catch (error) {
      const settings = await deps.getPipelineSettings.execute();
      return c.html(
        renderPage(
          PIPELINE_PAGE,
          <PipelineSettingsPage settings={settings} error={formatError(error)} />,
        ),
      );
    }
  });

  return router;
}
