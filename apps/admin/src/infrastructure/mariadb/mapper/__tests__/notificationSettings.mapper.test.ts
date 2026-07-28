import { describe, expect, it } from "vitest";
import { NotificationEvent } from "../../../../application/usecases/notification/notificationEvent.ts";
import {
  NotificationSettingsMapper,
  type NotificationSettingsRow,
} from "../notificationSettings.mapper.ts";

/**
 * テスト用の行を作る。
 * @param overrides - 差し替えたい列。
 * @returns `notification_settings` の 1 行。
 */
function row(overrides: Partial<NotificationSettingsRow> = {}): NotificationSettingsRow {
  return {
    id: "default",
    webhook: "v1.aaa.bbb.ccc",
    hint: "wxyz",
    enabled: true,
    events: NotificationEvent.AiGenerationCompleted,
    updatedAt: "2026-07-29 09:15:00",
    ...overrides,
  };
}

describe("NotificationSettingsMapper", () => {
  const mapper = new NotificationSettingsMapper();

  it("正常系: 行を要約へ写す（時刻は DB の文字列のまま）", () => {
    expect(mapper.map(row())).toEqual({
      hint: "wxyz",
      enabled: true,
      events: [NotificationEvent.AiGenerationCompleted],
      updatedAt: "2026-07-29 09:15:00",
      usable: false,
    });
  });

  it("正常系: 暗号文（webhook）を要約に含めない", () => {
    expect(JSON.stringify(mapper.map(row()))).not.toContain("v1.aaa.bbb.ccc");
  });

  it("正常系: 開封できた行は usable=true で写す", () => {
    expect(mapper.mapWith(row(), true).usable).toBe(true);
  });

  it("正常系: 無効化された行の enabled をそのまま写す", () => {
    expect(mapper.map(row({ enabled: false })).enabled).toBe(false);
  });

  it("正常系: イベント未選択（空文字）は空配列に写す", () => {
    expect(mapper.map(row({ events: "" })).events).toEqual([]);
  });

  it("異常系: 未知のイベント値は落として写す", () => {
    expect(mapper.map(row({ events: "PUBLISH_FAILED" })).events).toEqual([]);
  });
});
