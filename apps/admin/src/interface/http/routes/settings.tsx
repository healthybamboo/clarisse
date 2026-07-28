import { Hono } from "hono";
import type { DeleteAiCredential } from "../../../application/usecases/aiSettings/deleteAiCredential.ts";
import type { GetAiSettings } from "../../../application/usecases/aiSettings/getAiSettings.ts";
import type { SaveAiCredential } from "../../../application/usecases/aiSettings/saveAiCredential.ts";
import type { UpdateAiSettings } from "../../../application/usecases/aiSettings/updateAiSettings.ts";
import type { DeleteNotificationWebhook } from "../../../application/usecases/notification/deleteNotificationWebhook.ts";
import type { GetNotificationSettings } from "../../../application/usecases/notification/getNotificationSettings.ts";
import type { SaveNotificationWebhook } from "../../../application/usecases/notification/saveNotificationWebhook.ts";
import type { SendTestNotification } from "../../../application/usecases/notification/sendTestNotification.ts";
import type { UpdateNotificationSubscription } from "../../../application/usecases/notification/updateNotificationSubscription.ts";
import { formatError } from "../errorMessage.ts";
import {
  AiCredentialDeleteSchema,
  AiCredentialInputSchema,
  AiSettingsInputSchema,
} from "../schemas/aiSettingsInput.schema.ts";
import {
  NotificationSubscriptionInputSchema,
  NotificationWebhookInputSchema,
} from "../schemas/notificationSettingsInput.schema.ts";
import { AiSettingsPage } from "../views/AiSettingsPage.tsx";
import { NotificationSettingsPage } from "../views/NotificationSettingsPage.tsx";
import { renderPage } from "../views/render.tsx";

/**
 * 通知設定のルートが要求するユースケース束。
 * @property getNotificationSettings 登録状況と購読設定の解決。
 * @property saveNotificationWebhook 宛先 Webhook URL の登録。
 * @property updateNotificationSubscription 有効/無効・通知するイベントの更新。
 * @property deleteNotificationWebhook 宛先の削除。
 * @property sendTestNotification 登録済み宛先へのテスト送信。
 */
export interface NotificationRouteDeps {
  getNotificationSettings: GetNotificationSettings;
  saveNotificationWebhook: SaveNotificationWebhook;
  updateNotificationSubscription: UpdateNotificationSubscription;
  deleteNotificationWebhook: DeleteNotificationWebhook;
  sendTestNotification: SendTestNotification;
}

/**
 * 設定画面のルート束が要求するユースケース。
 * @property getAiSettings 使えるプロバイダと現在の設定の解決。
 * @property updateAiSettings 設定の保存。
 * @property saveAiCredential API キーの登録。
 * @property deleteAiCredential API キーの削除。
 * @property notifications 通知（Webhook）設定のユースケース束。
 */
export interface SettingsRouteDeps {
  getAiSettings: GetAiSettings;
  updateAiSettings: UpdateAiSettings;
  saveAiCredential: SaveAiCredential;
  deleteAiCredential: DeleteAiCredential;
  notifications: NotificationRouteDeps;
}

/** AI 設定画面の外枠（パンくず・現在地）。 */
const AI_PAGE = { title: "AI 設定", nav: "aiSettings", crumbs: <b>AI 設定</b> } as const;

/** 通知設定画面の外枠（パンくず・現在地）。 */
const NOTIFICATION_PAGE = {
  title: "通知設定",
  nav: "notifications",
  crumbs: <b>通知設定</b>,
} as const;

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

  const notifications = deps.notifications;

  /**
   * 通知設定ページを（失敗理由つきで）描き直す。
   * @param error - 直前の失敗理由。
   * @returns 描画済みの HTML 文字列。
   */
  async function renderNotifications(error: string): Promise<string> {
    const view = await notifications.getNotificationSettings.execute();
    return renderPage(NOTIFICATION_PAGE, <NotificationSettingsPage view={view} error={error} />);
  }

  router.get("/settings/notifications", async (c) => {
    const view = await notifications.getNotificationSettings.execute();
    return c.html(
      renderPage(
        NOTIFICATION_PAGE,
        <NotificationSettingsPage view={view} flash={c.req.query("flash")} />,
      ),
    );
  });

  router.post("/settings/notifications/webhook", async (c) => {
    try {
      const input = NotificationWebhookInputSchema.parse(await c.req.parseBody());
      await notifications.saveNotificationWebhook.execute(input.webhookUrl);
      return c.redirect("/settings/notifications?flash=Webhook URL を登録しました");
    } catch (error) {
      return c.html(await renderNotifications(formatError(error)), 400);
    }
  });

  router.post("/settings/notifications/webhook/delete", async (c) => {
    try {
      await notifications.deleteNotificationWebhook.execute();
      return c.redirect("/settings/notifications?flash=Webhook URL を削除しました");
    } catch (error) {
      return c.html(await renderNotifications(formatError(error)), 400);
    }
  });

  router.post("/settings/notifications/events", async (c) => {
    try {
      // チェックボックス群は同名で複数届くので all: true で配列として受ける。
      const input = NotificationSubscriptionInputSchema.parse(await c.req.parseBody({ all: true }));
      await notifications.updateNotificationSubscription.execute(input.enabled, input.events);
      return c.redirect("/settings/notifications?flash=通知設定を保存しました");
    } catch (error) {
      return c.html(await renderNotifications(formatError(error)), 400);
    }
  });

  router.post("/settings/notifications/test", async (c) => {
    try {
      await notifications.sendTestNotification.execute();
      return c.redirect(
        `/settings/notifications?flash=${encodeURIComponent("テスト通知を送信しました（Google Chat を確認してください）")}`,
      );
    } catch (error) {
      return c.html(await renderNotifications(formatError(error)), 400);
    }
  });

  return router;
}
