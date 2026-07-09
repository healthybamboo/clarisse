import { expect, test } from "@playwright/test";

// 環境回帰（本流）: reader が SSR で立ち上がり、Cloudflare D1 へ疎通できることを担保する。
test("reader home renders and reports D1 connectivity (SSR)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "D1 connectivity check" })).toBeVisible();
  await expect(page.getByText("D1 · connected")).toBeVisible();
});
