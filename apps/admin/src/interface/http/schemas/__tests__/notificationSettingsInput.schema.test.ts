import { describe, expect, it } from "vitest";
import { NotificationEvent } from "../../../../application/usecases/notification/notificationEvent.ts";
import {
  NotificationSubscriptionInputSchema,
  NotificationWebhookInputSchema,
} from "../notificationSettingsInput.schema.ts";

describe("NotificationWebhookInputSchema", () => {
  it("正常系: URL 文字列を受け取る（形の検証はユースケースに任せる）", () => {
    const input = NotificationWebhookInputSchema.parse({ webhookUrl: "https://example.com/hook" });
    expect(input.webhookUrl).toBe("https://example.com/hook");
  });

  it("異常系: 空文字は弾く", () => {
    expect(() => NotificationWebhookInputSchema.parse({ webhookUrl: "" })).toThrow();
  });
});

describe("NotificationSubscriptionInputSchema", () => {
  it("正常系: チェックが 1 個（文字列）でも配列に揃える", () => {
    const input = NotificationSubscriptionInputSchema.parse({
      enabled: "on",
      events: NotificationEvent.AiGenerationCompleted,
    });
    expect(input).toEqual({
      enabled: true,
      events: [NotificationEvent.AiGenerationCompleted],
    });
  });

  it("正常系: チェックが複数（配列）でもそのまま受ける", () => {
    const input = NotificationSubscriptionInputSchema.parse({
      enabled: "on",
      events: [NotificationEvent.AiGenerationCompleted],
    });
    expect(input.events).toEqual([NotificationEvent.AiGenerationCompleted]);
  });

  it("正常系: 未チェック（キーが届かない）は無効・イベント無しとして扱う", () => {
    expect(NotificationSubscriptionInputSchema.parse({})).toEqual({ enabled: false, events: [] });
  });

  it("異常系: 未知のイベント値は黙って落とす", () => {
    const input = NotificationSubscriptionInputSchema.parse({
      enabled: "on",
      events: ["PUBLISH_FAILED", NotificationEvent.AiGenerationCompleted],
    });
    expect(input.events).toEqual([NotificationEvent.AiGenerationCompleted]);
  });
});
