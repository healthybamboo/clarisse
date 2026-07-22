import { Hono } from "hono";
import type { DeleteAiCredential } from "../../../application/usecases/aiSettings/deleteAiCredential.ts";
import type { GetAiSettings } from "../../../application/usecases/aiSettings/getAiSettings.ts";
import type { SaveAiCredential } from "../../../application/usecases/aiSettings/saveAiCredential.ts";
import type { UpdateAiSettings } from "../../../application/usecases/aiSettings/updateAiSettings.ts";
import { formatError } from "../errorMessage.ts";
import {
  AiCredentialDeleteSchema,
  AiCredentialInputSchema,
  AiSettingsInputSchema,
} from "../schemas/aiSettingsInput.schema.ts";
import { AiSettingsPage } from "../views/AiSettingsPage.tsx";
import { renderPage } from "../views/render.tsx";

/**
 * 設定画面のルート束が要求するユースケース。
 * @property getAiSettings 使えるプロバイダと現在の設定の解決。
 * @property updateAiSettings 設定の保存。
 * @property saveAiCredential API キーの登録。
 * @property deleteAiCredential API キーの削除。
 */
export interface SettingsRouteDeps {
  getAiSettings: GetAiSettings;
  updateAiSettings: UpdateAiSettings;
  saveAiCredential: SaveAiCredential;
  deleteAiCredential: DeleteAiCredential;
}

/** AI 設定画面の外枠（パンくず・現在地）。 */
const AI_PAGE = { title: "AI 設定", nav: "aiSettings", crumbs: <b>AI 設定</b> } as const;

/**
 * 設定の UI ルータを組み立てる（薄く: parse → ユースケース 1 つ → React 描画）。
 * @param deps - 注入されるユースケース（{@link SettingsRouteDeps}）。
 * @returns マウント可能な Hono ルータ。
 */
export function settingsRoutes(deps: SettingsRouteDeps): Hono {
  const router = new Hono();

  router.get("/settings/ai", async (c) => {
    const view = await deps.getAiSettings.execute();
    return c.html(renderPage(AI_PAGE, <AiSettingsPage view={view} flash={c.req.query("flash")} />));
  });

  router.post("/settings/ai", async (c) => {
    try {
      const settings = AiSettingsInputSchema.parse(await c.req.parseBody());
      await deps.updateAiSettings.execute(settings);
      return c.redirect(`/settings/ai?flash=保存しました: ${settings.model}`);
    } catch (error) {
      const view = await deps.getAiSettings.execute();
      return c.html(
        renderPage(AI_PAGE, <AiSettingsPage view={view} error={formatError(error)} />),
        400,
      );
    }
  });

  router.post("/settings/ai/credentials", async (c) => {
    try {
      const input = AiCredentialInputSchema.parse(await c.req.parseBody());
      await deps.saveAiCredential.execute(input.provider, input.apiKey);
      return c.redirect(`/settings/ai?flash=${input.provider} の API キーを登録しました`);
    } catch (error) {
      const view = await deps.getAiSettings.execute();
      return c.html(
        renderPage(AI_PAGE, <AiSettingsPage view={view} error={formatError(error)} />),
        400,
      );
    }
  });

  router.post("/settings/ai/credentials/delete", async (c) => {
    try {
      const input = AiCredentialDeleteSchema.parse(await c.req.parseBody());
      await deps.deleteAiCredential.execute(input.provider);
      return c.redirect(`/settings/ai?flash=${input.provider} の API キーを削除しました`);
    } catch (error) {
      const view = await deps.getAiSettings.execute();
      return c.html(
        renderPage(AI_PAGE, <AiSettingsPage view={view} error={formatError(error)} />),
        400,
      );
    }
  });

  return router;
}
