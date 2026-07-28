import "reflect-metadata";
import { container } from "tsyringe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import { NotificationEvent } from "../notificationEvent.ts";
import { NotifyEvent } from "../notifyEvent.ts";
import { InMemoryNotificationSettingsRepository } from "./inMemoryNotificationSettingsRepository.ts";
import { RecordingNotifier } from "./recordingNotifier.ts";

const WEBHOOK_URL = "https://chat.googleapis.com/v1/spaces/AAA/messages?key=secret-key";

/**
 * fake を挿してユースケースを解決する。
 * @param settings - 通知設定の fake。
 * @param notifier - 送信口の fake。
 * @returns 解決済みのユースケース。
 */
function build(
  settings: InMemoryNotificationSettingsRepository,
  notifier: RecordingNotifier,
): NotifyEvent {
  const c = container.createChildContainer();
  c.register(TOKENS.NOTIFICATION_SETTINGS_REPOSITORY, { useValue: settings });
  c.register(TOKENS.NOTIFIER, { useValue: notifier });
  return c.resolve(NotifyEvent);
}

describe("NotifyEvent", () => {
  let settings: InMemoryNotificationSettingsRepository;
  let notifier: RecordingNotifier;

  beforeEach(() => {
    settings = new InMemoryNotificationSettingsRepository();
    settings.webhookUrl = WEBHOOK_URL;
    notifier = new RecordingNotifier();
    // 失敗時に console.warn が出るので、テスト出力を汚さないよう黙らせる。
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("正常系: 購読しているイベントなら登録済みの宛先へ送る", async () => {
    const sent = await build(settings, notifier).execute(
      NotificationEvent.AiGenerationCompleted,
      "生成が終わりました",
    );
    expect(sent).toBe(true);
    expect(notifier.sent).toEqual([{ webhookUrl: WEBHOOK_URL, text: "生成が終わりました" }]);
  });

  it("正常系: 通知が無効なら送らない", async () => {
    settings.enabled = false;
    const sent = await build(settings, notifier).execute(
      NotificationEvent.AiGenerationCompleted,
      "本文",
    );
    expect(sent).toBe(false);
    expect(notifier.sent).toEqual([]);
  });

  it("正常系: そのイベントを購読していなければ送らない", async () => {
    settings.events = [];
    const sent = await build(settings, notifier).execute(
      NotificationEvent.AiGenerationCompleted,
      "本文",
    );
    expect(sent).toBe(false);
    expect(notifier.sent).toEqual([]);
  });

  it("正常系: 宛先が未登録なら何もしない（例外にしない）", async () => {
    settings.webhookUrl = null;
    const sent = await build(settings, notifier).execute(
      NotificationEvent.AiGenerationCompleted,
      "本文",
    );
    expect(sent).toBe(false);
    expect(notifier.sent).toEqual([]);
  });

  it("異常系: 送信に失敗しても例外にせず false を返す（本処理を壊さない）", async () => {
    const failing = new RecordingNotifier(new Error("Google Chat が 500 を返しました"));
    const sent = await build(settings, failing).execute(
      NotificationEvent.AiGenerationCompleted,
      "本文",
    );
    expect(sent).toBe(false);
    expect(console.warn).toHaveBeenCalled();
  });

  it("異常系: 失敗のログに宛先 URL（キー）を出さない", async () => {
    const failing = new RecordingNotifier(new Error("Google Chat が 500 を返しました"));
    await build(settings, failing).execute(NotificationEvent.AiGenerationCompleted, "本文");
    const logged = vi.mocked(console.warn).mock.calls.flat().join(" ");
    expect(logged).not.toContain("secret-key");
  });
});
