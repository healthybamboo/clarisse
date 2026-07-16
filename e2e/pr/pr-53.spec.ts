import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// PR #53: ランキング実データ化の使い捨て e2e。seed が v_ranking_entry に編集ピック（サンプルを
// 1 位）を投入 → reader トップの「いま読まれている」1 位がそのサンプルに固定されることを確認。

const READER = "http://localhost:4321";
const TITLE = "Yen breaks 160 against the dollar";

test.beforeAll(() => {
  execSync("pnpm --filter clarisse-admin seed", { stdio: "inherit", env: process.env });
});

test("PR #53: いま読まれている 1 位が v_ranking_entry の編集ピックになる", async ({ page }) => {
  await page.goto(`${READER}/`);

  // 「いま読まれている」（aside=complementary）の先頭行が編集ピック（サンプル）
  const mostRead = page.getByRole("complementary");
  await expect(mostRead.getByText("Most read")).toBeVisible();
  await expect(mostRead.getByRole("link").first()).toContainText(TITLE);
});
