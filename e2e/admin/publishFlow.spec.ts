import { expect, test } from "@playwright/test";

// 永続化シナリオ（本流）: admin で作成 → publish → reader に反映される、を通す。
// データを実際に MariaDB / D1 へ永続化する。@pr は付けない（PR 専用ではない）。
test("admin creates an issue, publishes it, and the reader shows it", async ({ page, request }) => {
  const slug = "e2e-yen-160";
  const titleEn = `E2E Yen ${Date.now()}`;

  // 1) admin フォームで作成（MariaDB に保存）
  await page.goto("http://localhost:8787/");
  await page.fill('input[name="slug"]', slug);
  await page.fill('input[name="category"]', "business");
  await page.fill('input[name="title_en"]', titleEn);
  await page.fill('input[name="title_ja"]', "円160円突破");
  await page.click('form[action="/issues"] button[type="submit"]');
  await expect(page.locator(".flash.ok")).toContainText(slug);

  // 2) publish（D1 へ upsert）
  await page.click('form[action="/publish"] button[type="submit"]');
  await expect(page.locator(".flash.ok")).toContainText("公開");

  // 3) reader に反映
  const health = await request.get("http://localhost:4321/api/health");
  expect((await health.json()).d1).toBe("ok");
  await page.goto("http://localhost:4321/");
  await expect(page.getByRole("heading", { name: titleEn })).toBeVisible();
});
