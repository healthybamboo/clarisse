import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// PR #70: 未公開イシューの配信導線。下書きのままでは publish が必ず拒否されるので、
// 一覧・エディタとも配信ボタンを出さず「メタで公開にする」へ誘導する。公開に切り替えると
// 配信ボタンが戻り、実際に publish が通るところまでを貫通で確認する（録画が主目的）。

const ADMIN = "http://localhost:8787";
const STAMP = Date.now();
const SLUG = `pr70-draft-guard-${STAMP}`;
const CATEGORY_ID = "cat-pr70";

// admin を何度も往復し publish（wrangler）も走らせるので既定の 30s では足りない。
test.setTimeout(120_000);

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
    // 配信には参照カテゴリが公開済みである必要がある（公開の閉包）。
    await conn.query(
      `INSERT INTO categories (id, slug, name, color_token, publish_status)
       VALUES (?, ?, ?, ?, 'PUBLISHED')
       ON DUPLICATE KEY UPDATE publish_status = VALUES(publish_status)`,
      [CATEGORY_ID, "econ-pr70", JSON.stringify({ en: "Economy", ja: "経済" }), "--cat-econ"],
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
      [SLUG],
    );
    const mapId = rows[0]?.mapId as string | undefined;
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");
    if (mapId) {
      await conn.query("DELETE FROM causal_edges WHERE causal_map_id = ?", [mapId]);
      await conn.query("DELETE FROM causal_nodes WHERE causal_map_id = ?", [mapId]);
      await conn.query("DELETE FROM causal_maps WHERE id = ?", [mapId]);
    }
    await conn.query("DELETE FROM issues WHERE slug = ?", [SLUG]);
    await conn.query("DELETE FROM categories WHERE id = ?", [CATEGORY_ID]);
    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
  } finally {
    await conn.end();
  }
});

test("PR #70: 下書きは配信ボタンを出さず公開設定へ誘導し、公開にすると配信できる", async ({
  page,
}) => {
  // ── admin: 下書きを作る（公開状態は既定の「下書き」のまま）──
  await page.goto(`${ADMIN}/issues/new`);
  await page.fill('input[name="slug"]', SLUG);
  await page.fill('input[name="titleEn"]', "Draft publish guard");
  await page.fill('input[name="titleJa"]', "未公開の配信導線");
  await page.selectOption('select[name="categoryId"]', CATEGORY_ID);
  await page.click('button[type="submit"]');
  await expect(page.getByRole("status")).toContainText("下書きを作成しました");

  // ── エディタ: 未公開のうちは publish ボタンではなく案内文が出る ──
  await expect(page.getByRole("button", { name: "配信キャッシュへ publish" })).toHaveCount(0);
  await expect(page.getByText("「メタ」タブで公開にすると配信できる")).toBeVisible();

  // ── 一覧: 未公開の行は「配信」ではなく「公開設定」（メタタブへの導線）──
  await page.goto(`${ADMIN}/issues?q=${SLUG}`);
  const row = page.locator("tr", { hasText: SLUG });
  await expect(row).toContainText("下書き");
  await expect(row.getByRole("button", { name: "配信" })).toHaveCount(0);
  await row.getByRole("link", { name: "公開設定" }).click();

  // ── メタ: 公開状態を「公開」にして保存 ──
  await expect(page.locator('select[name="status"]')).toBeVisible();
  await page.selectOption('select[name="status"]', "PUBLISHED");
  await page.fill('input[name="publishedAt"]', "2026-07-24T00:00:00Z");
  await page.getByRole("button", { name: "メタを保存" }).click();
  await expect(page.getByRole("status")).toContainText("メタを保存しました");

  // 公開になればエディタにも publish ボタンが戻る。
  await expect(page.getByRole("button", { name: "配信キャッシュへ publish" })).toBeVisible();

  // ── 一覧: 「配信」が戻り、実際に publish が通る ──
  await page.goto(`${ADMIN}/issues?q=${SLUG}`);
  const published = page.locator("tr", { hasText: SLUG });
  await expect(published).toContainText("公開");
  await published.getByRole("button", { name: "配信" }).click();
  await expect(page.getByRole("status")).toContainText("publish しました");
});
