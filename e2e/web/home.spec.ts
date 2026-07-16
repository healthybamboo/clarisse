import { expect, test } from "@playwright/test";

// 環境回帰（本流）: reader のニューストップが SSR で立ち上がり、home loader が D1 を読めることを
// 担保する。データの有無に依存しないよう「マストヘッド（Clarisse）が出る＋D1 エラーが無い」を見る
// （publish→reader の実データ反映は #26 の本流フローで担保）。
test("reader top renders masthead and reads D1 without error (SSR)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("banner").getByText("Clarisse")).toBeVisible();
  await expect(page.getByText("D1 error")).toHaveCount(0);
});
