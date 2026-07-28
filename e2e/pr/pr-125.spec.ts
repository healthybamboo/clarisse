import { expect, test } from "@playwright/test";

// PR #125: 通知（Google Chat Webhook）設定を admin から登録・購読設定でき、宛先の平文が画面に出ないこと。
// 実際の Google Chat への送信は検証できないので、テスト送信は「宛先へ届かなかった理由が画面に出る」
// ところまでを確認する（送信経路が繋がっていることの証票）。使い捨て e2e（マージ前に削除）。

const ADMIN = "http://localhost:8787";

// 存在しないスペース宛の Google Chat URL。ホスト検証は通るが実際には届かない（テスト送信の失敗を見る）。
const WEBHOOK_URL =
  "https://chat.googleapis.com/v1/spaces/PR125E2E/messages?key=pr125-e2e-dummy-key-abcd";

test("通知設定を登録し、イベントを選び、宛先の平文を画面に出さない", async ({ page }) => {
  // サイドバーの「通知」が準備中ではなくリンクになっている。
  await page.goto(`${ADMIN}/`);
  await page.getByRole("link", { name: "通知" }).click();
  await expect(page).toHaveURL(`${ADMIN}/settings/notifications`);
  await expect(page.getByRole("heading", { name: "通知設定" })).toBeVisible();

  // 未登録の状態から Webhook URL を登録する。
  await page.locator("#webhookUrl").fill(WEBHOOK_URL);
  await page.getByRole("button", { name: "登録" }).click();
  await expect(page.getByRole("status")).toContainText("Webhook URL を登録しました");

  // 平文は返さず、末尾 4 文字のマスクだけを出す。
  await expect(page.getByText("登録済み ····abcd")).toBeVisible();
  expect(await page.content()).not.toContain("pr125-e2e-dummy-key-abcd");

  // 通知するイベントを選び直して保存できる。
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.getByRole("status")).toContainText("通知設定を保存しました");

  // テスト送信は実際には届かないので、失敗理由が画面に出る（送信経路が繋がっている証票）。
  await page.getByRole("button", { name: "テスト送信" }).click();
  await expect(page.getByRole("alert")).toBeVisible();

  // 後始末: 宛先を削除して未登録に戻す（編集元 DB に使い捨ての宛先を残さない）。
  await page.getByRole("button", { name: "削除" }).click();
  await expect(page.getByRole("status")).toContainText("Webhook URL を削除しました");
  await expect(page.getByText("未設定")).toBeVisible();
});
