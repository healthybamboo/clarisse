import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// PR #54: 記事一覧/検索ページの使い捨て e2e。seed 済みの公開記事に対し、/list の検索が
// タイトル部分一致で絞り込むこと・該当なしで空表示になることを確認する。

const READER = "http://localhost:4321";

test.beforeAll(() => {
  execSync("pnpm --filter clarisse-admin seed", { stdio: "inherit", env: process.env });
});

test("PR #54: /list の検索がタイトル一致で絞り込む", async ({ page }) => {
  // 検索語に一致するカードが出る
  await page.goto(`${READER}/list?q=yen`);
  await expect(page.getByRole("heading", { name: /Results for/ })).toBeVisible();
  await expect(page.getByText("Yen breaks 160 against the dollar").first()).toBeVisible();

  // 該当なしは空表示
  await page.goto(`${READER}/list?q=zzznomatch`);
  await expect(page.getByText("No matching stories.")).toBeVisible();
});
