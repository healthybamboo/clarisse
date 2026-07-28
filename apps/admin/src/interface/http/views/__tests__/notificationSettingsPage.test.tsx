import { describe, expect, it } from "vitest";
import type { NotificationSettingsSummary } from "../../../../application/ports/notificationSettingsRepository.ts";
import type { NotificationSettingsView } from "../../../../application/usecases/notification/getNotificationSettings.ts";
import { NotificationEvent } from "../../../../application/usecases/notification/notificationEvent.ts";
import { NotificationSettingsPage } from "../NotificationSettingsPage.tsx";
import { renderPage } from "../render.tsx";

/**
 * 登録済み設定の要約を作る。
 * @param overrides - 差し替えたい項目。
 * @returns 表示用の要約。
 */
function summary(
  overrides: Partial<NotificationSettingsSummary> = {},
): NotificationSettingsSummary {
  return {
    hint: "-key",
    enabled: true,
    events: [NotificationEvent.AiGenerationCompleted],
    updatedAt: "2026-07-29 09:15:00",
    usable: true,
    ...overrides,
  };
}

/**
 * ページを HTML 文字列へ描画する。
 * @param view - 画面に渡す状態。
 * @returns SSR 済みの HTML。
 */
function render(view: NotificationSettingsView): string {
  return renderPage(
    { title: "通知設定", nav: "notifications", crumbs: "通知設定" },
    <NotificationSettingsPage view={view} />,
  );
}

describe("NotificationSettingsPage", () => {
  it("正常系: 未登録なら「未設定」を出し、先に宛先を登録するよう促す", () => {
    const html = render({ canStoreKeys: true, settings: null });
    expect(html).toContain("未設定");
    expect(html).toContain("まず右の「Webhook URL」を登録してください");
    expect(html).toContain("disabled");
  });

  it("正常系: 登録済みならマスク表示だけを出す（平文は出さない）", () => {
    const html = render({ canStoreKeys: true, settings: summary() });
    expect(html).toContain("登録済み ····-key");
    expect(html).toContain("2026-07-29 09:15 UTC");
  });

  it("正常系: 通知イベントのチェックボックスを列挙から描く", () => {
    const html = render({ canStoreKeys: true, settings: summary() });
    expect(html).toContain(`value="${NotificationEvent.AiGenerationCompleted}"`);
    expect(html).toContain("AI 生成が完了したとき");
  });

  it("正常系: 購読していないイベントのチェックは外して描く", () => {
    const checked = render({ canStoreKeys: true, settings: summary() });
    const unchecked = render({ canStoreKeys: true, settings: summary({ events: [] }) });
    expect(checked).toContain("checked");
    // 「通知を有効にする」だけがチェック済みになるので、checked の数が減る。
    expect(unchecked.split("checked").length).toBeLessThan(checked.split("checked").length);
  });

  it("正常系: 各操作の POST 先を出す（登録・削除・購読・テスト送信）", () => {
    const html = render({ canStoreKeys: true, settings: summary() });
    expect(html).toContain('action="/settings/notifications/webhook"');
    expect(html).toContain('action="/settings/notifications/webhook/delete"');
    expect(html).toContain('action="/settings/notifications/events"');
    expect(html).toContain('action="/settings/notifications/test"');
  });

  it("異常系: マスタ鍵が無ければ登録できない旨を出す", () => {
    const html = render({ canStoreKeys: false, settings: null });
    expect(html).toContain("CLARISSE_SECRET_KEY");
    expect(html).toContain("平文では保存しません");
  });

  it("異常系: マスタ鍵が合わず開封できない登録は、登録し直すよう促す", () => {
    const html = render({ canStoreKeys: true, settings: summary({ usable: false }) });
    expect(html).toContain("マスタ鍵が合わず開けません");
  });
});
