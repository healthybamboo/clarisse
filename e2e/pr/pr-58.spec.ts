import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// PR #58: カテゴリ登録 UI・サイドバーの編集者表示の削除・AI 生成動線。
// カテゴリを実フォームで作って一覧に出るところまでを操作で通し、サイドバーから編集者表示が
// 消えていること、API キーが無い環境では AI の導線ごと出ないことを確認する（動画に残る）。
// CI には ANTHROPIC_API_KEY を置いていないので、ここで通せるのは「無効化されている側」まで。
// 実際の生成は有効なキーを入れて手で確認する。

const ADMIN = "http://localhost:8787";
const STAMP = Date.now();
const CATEGORY_SLUG = `pr58-cat-${STAMP}`;

/**
 * 編集元（MariaDB）へ接続する。CI ではサービスコンテナ、ローカルでは docker compose の 3307。
 * @returns 接続済みのコネクション。
 */
async function connect() {
  return mysql.createConnection({
    host: process.env.MARIADB_HOST ?? "127.0.0.1",
    port: Number(process.env.MARIADB_PORT ?? 3307),
    user: process.env.MARIADB_USER ?? "clarisse",
    password: process.env.MARIADB_PASSWORD ?? "clarisse",
    database: process.env.MARIADB_DATABASE ?? "clarisse_admin",
  });
}

test.afterAll(async () => {
  const conn = await connect();
  try {
    await conn.query("DELETE FROM categories WHERE slug = ?", [CATEGORY_SLUG]);
  } finally {
    await conn.end();
  }
});

test("PR #58: カテゴリを UI で登録でき、編集者表示は消え、鍵が無ければ AI 導線は出ない", async ({
  page,
}) => {
  // ── サイドバー: 編集者表示は無く、カタログにカテゴリが並ぶ ──
  await page.goto(`${ADMIN}/`);
  const sidebar = page.locator(".sidebar");
  await expect(sidebar).toContainText("CONSOLE");
  await expect(sidebar).not.toContainText("編集者");
  await expect(sidebar).not.toContainText("solo · admin");
  await expect(sidebar.locator(".foot")).toHaveCount(0);
  await expect(sidebar.locator("a", { hasText: "カテゴリ" })).toBeVisible();

  // ── カテゴリ: 実フォームで登録 → 一覧に反映 ──
  await sidebar.locator("a", { hasText: "カテゴリ" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("カテゴリ");
  await page.getByRole("link", { name: "カテゴリを追加" }).click();
  await page.fill('input[name="slug"]', CATEGORY_SLUG);
  await page.fill('input[name="nameEn"]', "PR58 Technology");
  await page.fill('input[name="nameJa"]', "PR58 テクノロジー");
  await page.selectOption('select[name="colorToken"]', "--cat-it");
  await page.selectOption('select[name="status"]', "PUBLISHED");
  await page.click('button[type="submit"]');

  await expect(page.getByRole("status")).toContainText(`作成しました: ${CATEGORY_SLUG}`);
  const row = page.locator("tr", { hasText: CATEGORY_SLUG });
  await expect(row).toContainText("PR58 テクノロジー");
  await expect(row).toContainText("テクノロジー（ブルー）");
  await expect(row).toContainText("公開");

  // ── 編集して反映される ──
  await row.getByRole("link", { name: "編集" }).click();
  await expect(page.locator('input[name="slug"]')).toHaveValue(CATEGORY_SLUG);
  await page.fill('input[name="nameJa"]', "PR58 テクノロジー（改）");
  await page.click('button[type="submit"]');
  await expect(page.getByRole("status")).toContainText(`更新しました: ${CATEGORY_SLUG}`);
  await expect(page.locator("tr", { hasText: CATEGORY_SLUG })).toContainText(
    "PR58 テクノロジー（改）",
  );

  // ── 登録したカテゴリがイシュー作成の選択肢に出る（一周できる） ──
  await page.goto(`${ADMIN}/issues/new`);
  await expect(page.locator('select[name="categoryId"]')).toContainText("PR58 テクノロジー（改）");

  // ── AI 導線: 鍵が無い環境では出さない ──
  await page.goto(`${ADMIN}/issues`);
  await expect(page.getByRole("link", { name: "手動で追加" })).toBeVisible();
  await expect(page.getByRole("link", { name: "AI で作る" })).toHaveCount(0);

  await page.goto(`${ADMIN}/issues/generate`);
  // 導線を踏んでも 404 ではなく、理由を添えて設定画面（＝直せる場所）へ送る。
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("AI 設定");
  await expect(page.getByRole("status")).toContainText("API キーの登録が必要");
});
