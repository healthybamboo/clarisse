import "reflect-metadata";
import { container, type DependencyContainer } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { DeleteNotificationWebhook } from "../deleteNotificationWebhook.ts";
import { GetNotificationSettings } from "../getNotificationSettings.ts";
import { NotificationEvent } from "../notificationEvent.ts";
import { NotificationValidationError } from "../notificationValidationError.ts";
import { SaveNotificationWebhook } from "../saveNotificationWebhook.ts";
import { SendTestNotification } from "../sendTestNotification.ts";
import { UpdateNotificationSubscription } from "../updateNotificationSubscription.ts";
import { InMemoryNotificationSettingsRepository } from "./inMemoryNotificationSettingsRepository.ts";
import { RecordingNotifier } from "./recordingNotifier.ts";

const WEBHOOK_URL = "https://chat.googleapis.com/v1/spaces/AAA/messages?key=secret-key";

describe("通知設定のユースケース", () => {
  let settings: InMemoryNotificationSettingsRepository;
  let notifier: RecordingNotifier;
  let c: DependencyContainer;

  beforeEach(() => {
    settings = new InMemoryNotificationSettingsRepository();
    notifier = new RecordingNotifier();
    c = container.createChildContainer();
    c.register(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY, { useValue: settings });
    c.register(TOKENS.NOTIFIER, { useValue: notifier });
  });

  describe("SaveNotificationWebhook", () => {
    it("正常系: Google Chat の https URL を登録する（前後の空白は落とす）", async () => {
      await c.resolve(SaveNotificationWebhook).execute(` ${WEBHOOK_URL} `);
      expect(settings.webhookUrl).toBe(WEBHOOK_URL);
    });

    it("異常系: URL の形式が不正なら登録しない", async () => {
      await expect(c.resolve(SaveNotificationWebhook).execute("チャットに送って")).rejects.toThrow(
        NotificationValidationError,
      );
      expect(settings.webhookUrl).toBeNull();
    });

    it("異常系: http（平文）の宛先は登録しない", async () => {
      const url = "http://chat.googleapis.com/v1/spaces/AAA/messages?key=k";
      await expect(c.resolve(SaveNotificationWebhook).execute(url)).rejects.toThrow(
        NotificationValidationError,
      );
      expect(settings.webhookUrl).toBeNull();
    });

    it("異常系: Google Chat 以外のホストへは登録しない（宛先の取り違えでキーを撒かない）", async () => {
      await expect(
        c.resolve(SaveNotificationWebhook).execute("https://example.com/hook?key=k"),
      ).rejects.toThrow(NotificationValidationError);
      expect(settings.webhookUrl).toBeNull();
    });
  });

  describe("UpdateNotificationSubscription", () => {
    it("正常系: 有効/無効とイベントの選択を保存する", async () => {
      settings.webhookUrl = WEBHOOK_URL;
      await c
        .resolve(UpdateNotificationSubscription)
        .execute(true, [NotificationEvent.AiGenerationCompleted]);
      expect(settings.enabled).toBe(true);
      expect(settings.events).toEqual([NotificationEvent.AiGenerationCompleted]);
    });

    it("正常系: 無効化はイベント未選択でも保存できる（通知を止める操作）", async () => {
      settings.webhookUrl = WEBHOOK_URL;
      await c.resolve(UpdateNotificationSubscription).execute(false, []);
      expect(settings.enabled).toBe(false);
      expect(settings.events).toEqual([]);
    });

    it("異常系: 宛先が未登録なら保存しない", async () => {
      await expect(
        c
          .resolve(UpdateNotificationSubscription)
          .execute(true, [NotificationEvent.AiGenerationCompleted]),
      ).rejects.toThrow(NotificationValidationError);
    });

    it("異常系: 有効なのにイベントを 1 つも選んでいなければ弾く", async () => {
      settings.webhookUrl = WEBHOOK_URL;
      await expect(c.resolve(UpdateNotificationSubscription).execute(true, [])).rejects.toThrow(
        NotificationValidationError,
      );
    });
  });

  describe("GetNotificationSettings", () => {
    it("正常系: 未登録なら settings は null（登録可否だけ返す）", async () => {
      const view = await c.resolve(GetNotificationSettings).execute();
      expect(view).toEqual({ canStoreKeys: true, settings: null });
    });

    it("正常系: 登録済みでも宛先の平文は返さない（マスクだけ）", async () => {
      settings.webhookUrl = WEBHOOK_URL;
      const view = await c.resolve(GetNotificationSettings).execute();
      expect(JSON.stringify(view)).not.toContain("secret-key");
      expect(view.settings?.hint).toBe("-key");
    });

    it("正常系: マスタ鍵が無い環境では登録不可として返す", async () => {
      const child = container.createChildContainer();
      child.register(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY, {
        useValue: new InMemoryNotificationSettingsRepository(false),
      });
      expect((await child.resolve(GetNotificationSettings).execute()).canStoreKeys).toBe(false);
    });
  });

  describe("DeleteNotificationWebhook", () => {
    it("正常系: 宛先を削除する", async () => {
      settings.webhookUrl = WEBHOOK_URL;
      await c.resolve(DeleteNotificationWebhook).execute();
      expect(settings.webhookUrl).toBeNull();
    });

    it("正常系: 未登録でも失敗しない（冪等）", async () => {
      await expect(c.resolve(DeleteNotificationWebhook).execute()).resolves.toBeUndefined();
    });
  });

  describe("SendTestNotification", () => {
    it("正常系: 無効化されていても登録済みの宛先へ 1 通送る", async () => {
      settings.webhookUrl = WEBHOOK_URL;
      settings.enabled = false;
      settings.events = [];
      await c.resolve(SendTestNotification).execute();
      expect(notifier.sent).toHaveLength(1);
      expect(notifier.sent[0].webhookUrl).toBe(WEBHOOK_URL);
    });

    it("異常系: 宛先が未登録なら理由を返す", async () => {
      await expect(c.resolve(SendTestNotification).execute()).rejects.toThrow(
        NotificationValidationError,
      );
    });

    it("異常系: マスタ鍵が合わず開封できない場合も理由を返す", async () => {
      const child = container.createChildContainer();
      const unopenable = new InMemoryNotificationSettingsRepository(true, false);
      unopenable.webhookUrl = WEBHOOK_URL;
      child.register(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY, { useValue: unopenable });
      child.register(TOKENS.NOTIFIER, { useValue: notifier });
      await expect(child.resolve(SendTestNotification).execute()).rejects.toThrow(
        NotificationValidationError,
      );
      expect(notifier.sent).toEqual([]);
    });

    it("異常系: 送信に失敗したら例外で返す（テストの目的は失敗を見ること）", async () => {
      const child = container.createChildContainer();
      settings.webhookUrl = WEBHOOK_URL;
      child.register(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY, { useValue: settings });
      child.register(TOKENS.NOTIFIER, {
        useValue: new RecordingNotifier(new Error("Google Chat が 404 を返しました")),
      });
      await expect(child.resolve(SendTestNotification).execute()).rejects.toThrow(
        "Google Chat が 404 を返しました",
      );
    });
  });
});
