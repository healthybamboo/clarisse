import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// PR #56: 媒体マスタ(Outlet)の CRUD。admin の実フォーム（JSON ではない）で作成 → 一覧反映 →
// 編集（種別変更）→ 反映、不正 slug の検証差し戻し、を実際に操作して確認する（動画に残る）。

const ADMIN = "http://localhost:8787";
// 再実行での slug 衝突を避けるため一意化。afterAll で片付ける。
const SLUG = `pr56-outlet-${Date.now()}`;

test.afterAll(() => {
  try {
    execSync(
      `docker exec clarisse-mariadb mariadb -uclarisse -pclarisse clarisse_admin -e "DELETE FROM outlets WHERE slug='${SLUG}';"`,
      { stdio: "ignore" },
    );
  } catch {
    // ローカルで docker が無い等は無視（証票が主目的）。
  }
});

test("PR #56: 媒体を実フォームで作成・編集でき、不正 slug は差し戻す", async ({ page }) => {
  // 作成
  await page.goto(`${ADMIN}/outlets/new`);
  await page.fill('input[name="slug"]', SLUG);
  await page.fill('input[name="nameEn"]', "PR56 Wire");
  await page.fill('input[name="nameJa"]', "PR56 通信");
  await page.selectOption('select[name="type"]', "WIRE_SERVICE");
  await page.selectOption('select[name="status"]', "PUBLISHED");
  await page.click('button[type="submit"]');

  // 一覧に反映（flash ＋ 行）
  await expect(page.getByText(`作成しました: ${SLUG}`)).toBeVisible();
  const row = page.locator("tr", { hasText: SLUG });
  await expect(row).toContainText("PR56 通信");
  await expect(row).toContainText("通信社");
  await expect(row).toContainText("公開");

  // 編集: 種別を「研究所」に変更
  await row.getByRole("link", { name: "編集" }).click();
  await expect(page.locator('input[name="slug"]')).toHaveValue(SLUG);
  await page.selectOption('select[name="type"]', "INSTITUTE");
  await page.click('button[type="submit"]');
  await expect(page.getByText(`更新しました: ${SLUG}`)).toBeVisible();
  await expect(page.locator("tr", { hasText: SLUG })).toContainText("研究所");

  // 検証差し戻し: 不正 slug はエラー表示＆入力保持（新規作成は失敗する）
  await page.goto(`${ADMIN}/outlets/new`);
  await page.fill('input[name="slug"]', "Not A Slug!");
  await page.fill('input[name="nameEn"]', "Bad");
  await page.click('button[type="submit"]');
  await expect(page.getByRole("alert")).toContainText("invalid slug");
  await expect(page.locator('input[name="slug"]')).toHaveValue("Not A Slug!");
});
