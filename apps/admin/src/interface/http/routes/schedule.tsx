import { Hono } from "hono";
import type { RefreshRanking } from "../../../application/usecases/ranking/refreshRanking.ts";
import type { GetGenerationSchedule } from "../../../application/usecases/schedule/getGenerationSchedule.ts";
import type { GetScheduleRuns } from "../../../application/usecases/schedule/getScheduleRuns.ts";
import {
  ScheduleTickOutcome,
  type TickGenerationSchedule,
} from "../../../application/usecases/schedule/tickGenerationSchedule.ts";
import type { UpdateGenerationSchedule } from "../../../application/usecases/schedule/updateGenerationSchedule.ts";
import type { SharedSecretGuard } from "../../../infrastructure/crypto/sharedSecretGuard.ts";
import { formatError } from "../errorMessage.ts";
import { ScheduleInputSchema } from "../schemas/scheduleInput.schema.ts";
import { renderPage } from "../views/render.tsx";
import { ScheduleSettingsPage } from "../views/ScheduleSettingsPage.tsx";

/**
 * ティッカーが共有シークレットを提示するリクエストヘッダ名。
 *
 * k8s の CronJob（`curl -H`）と admin の両方が知っている必要があるので、名前をここ 1 箇所に置く。
 */
export const SCHEDULE_TICK_HEADER = "x-clarisse-schedule-token";

/**
 * スケジュール設定のルート束が要求する依存。
 * @property getGenerationSchedule いまのスケジュール設定の取得。
 * @property updateGenerationSchedule 設定の保存（＝次回実行時刻の再計算）。
 * @property tickGenerationSchedule ティッカーに叩かれたときの実行判定。
 * @property getScheduleRuns 実行記録の取得（ページ単位）。
 * @property tickGuard 起動口を守る共有シークレットの番人。
 * @property refreshRanking 実閲覧数からランキングを作り直す。計測（Web Analytics）が未設定の
 *   環境では `null`（起動口は 503 を返す）。
 */
export interface ScheduleRouteDeps {
  getGenerationSchedule: GetGenerationSchedule;
  updateGenerationSchedule: UpdateGenerationSchedule;
  tickGenerationSchedule: TickGenerationSchedule;
  getScheduleRuns: GetScheduleRuns;
  tickGuard: SharedSecretGuard;
  refreshRanking: RefreshRanking | null;
}

/** スケジュール設定画面の外枠（パンくず・現在地）。 */
const SCHEDULE_PAGE = {
  title: "スケジュール設定",
  nav: "schedule",
  crumbs: <b>スケジュール設定</b>,
} as const;

/**
 * 定期生成の UI ルータと、ティッカーの起動口を組み立てる（薄く: parse → ユースケース 1 つ → 描画）。
 *
 * 起動口（`POST /internal/schedule/tick`）は**画面ではなくクラスタ内の CronJob 用**。共有
 * シークレットが一致しなければ 401 を返し、未設定なら 503（口を閉じている）を返す。叩かれた側は
 * 「いま実行すべきか」を保存済みスケジュールから判定し、該当するときだけバッチを積む。
 * @param deps - 注入される依存（{@link ScheduleRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function scheduleRoutes(deps: ScheduleRouteDeps): Hono {
  const router = new Hono();

  router.get("/settings/schedule", async (c) => {
    const [schedule, runs] = await Promise.all([
      deps.getGenerationSchedule.execute(),
      deps.getScheduleRuns.execute(Number(c.req.query("page") ?? 1)),
    ]);
    return c.html(
      renderPage(
        SCHEDULE_PAGE,
        <ScheduleSettingsPage
          schedule={schedule}
          runs={runs}
          tickerReady={deps.tickGuard.isConfigured()}
          flash={c.req.query("flash")}
          error={c.req.query("error")}
        />,
      ),
    );
  });

  router.post("/settings/schedule", async (c) => {
    try {
      const command = ScheduleInputSchema.parse(await c.req.parseBody());
      const saved = await deps.updateGenerationSchedule.execute(command);
      const flash = saved.enabled
        ? `スケジュールを保存しました（次回 ${saved.nextRunAt ?? "—"}）`
        : "スケジュールを保存しました（定期生成は停止中）";
      return c.redirect(`/settings/schedule?flash=${encodeURIComponent(flash)}`);
    } catch (error) {
      const [schedule, runs] = await Promise.all([
        deps.getGenerationSchedule.execute(),
        deps.getScheduleRuns.execute(),
      ]);
      return c.html(
        renderPage(
          SCHEDULE_PAGE,
          <ScheduleSettingsPage
            schedule={schedule}
            runs={runs}
            tickerReady={deps.tickGuard.isConfigured()}
            error={formatError(error)}
          />,
        ),
        400,
      );
    }
  });

  // ランキングの更新口。生成のティッカーと**同じ共有シークレット**で守る（CronJob が 1 つ増える
  // だけで、新しい認証の仕組みは足さない）。生成とは別スケジュールで回せるよう口を分ける
  // ——ランキングは 1 日 1 回で十分だが、生成はもっと細かく回すため。
  router.post("/internal/ranking/refresh", async (c) => {
    if (!deps.tickGuard.isConfigured()) {
      return c.json({ outcome: "disabled", message: "CLARISSE_SCHEDULE_TOKEN が未設定です" }, 503);
    }
    if (!deps.tickGuard.authorize(c.req.header(SCHEDULE_TICK_HEADER))) {
      return c.json({ outcome: "unauthorized" }, 401);
    }
    if (deps.refreshRanking === null) {
      return c.json(
        {
          outcome: "disabled",
          message: "Web Analytics が未設定です（CF_WEB_ANALYTICS_SITE_TAG と Cloudflare の設定）",
        },
        503,
      );
    }
    try {
      const result = await deps.refreshRanking.execute();
      return c.json({ outcome: "ok", ...result });
    } catch (error) {
      // 失敗は 5xx にして CronJob の失敗として気づけるようにする（黙って古い順位を出し続けない）。
      return c.json({ outcome: "failed", message: formatError(error) }, 500);
    }
  });

  router.post("/internal/schedule/tick", async (c) => {
    if (!deps.tickGuard.isConfigured()) {
      return c.json({ outcome: "disabled", message: "CLARISSE_SCHEDULE_TOKEN が未設定です" }, 503);
    }
    if (!deps.tickGuard.authorize(c.req.header(SCHEDULE_TICK_HEADER))) {
      return c.json({ outcome: "unauthorized" }, 401);
    }
    const result = await deps.tickGenerationSchedule.execute();
    // 起動できなかった回だけ 5xx にして、k8s 側（CronJob の失敗）からも気づけるようにする。
    // 「まだ時刻でない」は正常なので 200（ティッカーはほとんどの回これを受け取る）。
    return c.json(result, result.outcome === ScheduleTickOutcome.Failed ? 500 : 200);
  });

  return router;
}
