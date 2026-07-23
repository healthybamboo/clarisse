import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// PR #62: イシューのヒーロー画像（admin 入稿 → R2 → reader 表示）。
// CI には R2 を設定していないので、ここで通せるのは admin メタタブに入稿セクションが出て、R2 未設定なら
// 「未設定」通知になるところまで（＝これまで入稿の場所が無かった、を解消したことの確認）。
// 実際の入稿と reader 表示は R2 を設定して手で確認する（PR 本文参照）。

const ADMIN = "http://localhost:8787";
const STAMP = Date.now();
const ISSUE_SLUG = `pr62-issue-${STAMP}`;
const CATEGORY_ID = "cat-pr62";

/**
 * 編集元（MariaDB）へ接続する。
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

test.beforeAll(async () => {
  const conn = await connect();
  try {
    await conn.query(
      `INSERT INTO categories (id, slug, name, color_token, publish_status)
       VALUES (?, ?, ?, ?, 'PUBLISHED')
       ON DUPLICATE KEY UPDATE publish_status = VALUES(publish_status)`,
      [CATEGORY_ID, "econ-pr62", JSON.stringify({ en: "Economy", ja: "経済" }), "--cat-econ"],
    );
  } finally {
    await conn.end();
  }
});

test.afterAll(async () => {
  const conn = await connect();
  try {
    const [rows] = await conn.query<mysql.RowDataPacket[]>(
      "SELECT cm.id AS mapId FROM causal_maps cm JOIN issues i ON i.id = cm.topic_id WHERE i.slug = ?",
      [ISSUE_SLUG],
    );
    const mapId = rows[0]?.mapId as string | undefined;
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");
    if (mapId) {
      await conn.query("DELETE FROM causal_nodes WHERE causal_map_id = ?", [mapId]);
      await conn.query("DELETE FROM causal_maps WHERE id = ?", [mapId]);
    }
    await conn.query("DELETE FROM issues WHERE slug = ?", [ISSUE_SLUG]);
    await conn.query("DELETE FROM categories WHERE id = ?", [CATEGORY_ID]);
    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
  } finally {
    await conn.end();
  }
});

test("PR #62: メタタブにヒーロー画像の入稿場所が出る（R2 未設定なら理由を出す）", async ({
  page,
}) => {
  // ── 下書きを作ってメタタブへ ──
  await page.goto(`${ADMIN}/issues/new`);
  await page.fill('input[name="slug"]', ISSUE_SLUG);
  await page.fill('input[name="titleEn"]', "PR62 hero image");
  await page.fill('input[name="titleJa"]', "PR62 ヒーロー画像");
  await page.fill('textarea[name="leadEn"]', "Hero image upload slot.");
  await page.fill('textarea[name="leadJa"]', "ヒーロー画像の入稿場所。");
  await page.selectOption('select[name="categoryId"]', CATEGORY_ID);
  await page.click('button[type="submit"]');
  await expect(page.getByRole("status")).toContainText("下書きを作成しました");

  await page.getByRole("link", { name: "メタ" }).click();

  // ── ヒーロー画像セクションがある（これまで入稿の場所が無かったのを解消） ──
  await expect(page.getByRole("heading", { name: "ヒーロー画像", exact: true })).toBeVisible();
  await expect(page.getByText("まだヒーロー画像がありません")).toBeVisible();

  // ── CI は R2 未設定なので、入稿は無効化され理由が出る（ファイル入力は出さない） ──
  await expect(page.getByRole("alert")).toContainText("R2");
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
});
