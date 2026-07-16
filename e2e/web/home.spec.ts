import { expect, test } from "@playwright/test";

// 環境回帰（本流）: reader が SSR で立ち上がり、home loader が D1 を読めることを担保する。
// データの有無に依存しないよう「News シェルが描画され、D1 エラーが出ていない」ことを見る
// （publish→reader の実データ反映は #26 の本流フローで担保）。
test("reader home renders and reads D1 without error (SSR)", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "News" })).toBeVisible();
  await expect(page.getByText("D1 error")).toHaveCount(0);
});
