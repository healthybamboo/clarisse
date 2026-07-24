import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// PR #66: 出典付き因果マップ。admin のノードインスペクタで出典（媒体・URL・見出し・要点）を入力 →
// publish（編集元 → D1）→ reader の因果ノードに出典が引用リンクとして出る、を貫通で確認する。
// 証票として残す使い捨て e2e（録画が主目的）。実 AI（web 検索）は使わず、出典を手入力して経路を通す。

const ADMIN = "http://localhost:8787";
const READER = "http://localhost:4321";
const STAMP = Date.now();
const SLUG = `pr66-sources-${STAMP}`;
const CATEGORY_ID = "cat-pr66";

// admin を何十回も往復し publish も走らせるので既定の 30s では足りない。
test.setTimeout(120_000);

const SOURCE = {
  outlet: "Reuters",
  url: "https://www.reuters.com/markets/pr66-rate-gap",
  title: "Fed holds rates steady as inflation lingers",
  noteJa: "FRBは高金利を来年まで維持すると示唆した。",
  noteEn: "The Fed signaled rates would stay high into next year.",
};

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
      [CATEGORY_ID, "econ-pr66", JSON.stringify({ en: "Economy", ja: "経済" }), "--cat-econ"],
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

test("PR #66: 出典を admin で入力 → publish → reader に引用リンクが出る", async ({ page }) => {
  // ── admin: 下書きを作る（焦点ノードが 1 つできる）──
  await page.goto(`${ADMIN}/issues/new`);
  await page.fill('input[name="slug"]', SLUG);
  await page.fill('input[name="titleEn"]', "Sourced causal map");
  await page.fill('input[name="titleJa"]', "出典付き因果マップ");
  await page.fill('textarea[name="leadEn"]', "Deep-research sources attached to a causal node.");
  await page.fill('textarea[name="leadJa"]', "因果ノードに出典を結びつける。");
  await page.selectOption('select[name="categoryId"]', CATEGORY_ID);
  await page.click('button[type="submit"]');
  await expect(page.getByRole("status")).toContainText("下書きを作成しました");

  // ── 因果マップ: 原因ノードを 1 つ足し、インスペクタで出典スロットを埋めて保存 ──
  const inspector = page.locator(".inspector");
  await page.getByRole("button", { name: "＋ 原因を追加" }).click();
  await expect(inspector).toContainText("ノード詳細");

  await inspector.locator('input[name="titleJa"]').fill("日米の金利差");
  await inspector.locator(".langtabs-tab--en").click();
  await inspector.locator('input[name="titleEn"]').fill("US-Japan rate gap");
  await inspector.locator(".langtabs-tab--ja").click();
  await inspector.locator('select[name="label"]').selectOption("FACT");
  await inspector.locator('input[name="confidence"]').fill("78");

  // 出典スロット（1 行目）を入力する。URL のある行だけ保存される。
  await inspector.locator('input[name="source0Outlet"]').fill(SOURCE.outlet);
  await inspector.locator('input[name="source0Url"]').fill(SOURCE.url);
  await inspector.locator('input[name="source0Title"]').fill(SOURCE.title);
  await inspector.locator('input[name="source0NoteJa"]').fill(SOURCE.noteJa);
  await inspector.locator('input[name="source0NoteEn"]').fill(SOURCE.noteEn);

  await page.getByRole("button", { name: "ノードを保存" }).click();
  await expect(page.getByRole("status")).toContainText("ノードを保存しました");

  // 保存後にインスペクタへ戻ると、入力した出典が残っている（＝再保存で落ちない）。
  await expect(inspector.locator('input[name="source0Url"]')).toHaveValue(SOURCE.url);

  // ── メタ: 公開状態と公開日時を入れて保存 ──
  await page.getByRole("link", { name: "メタ" }).click();
  await page.selectOption('select[name="status"]', "PUBLISHED");
  await page.fill('input[name="publishedAt"]', "2026-07-24T00:00:00Z");
  await page.getByRole("button", { name: "メタを保存" }).click();
  await expect(page.getByRole("status")).toContainText("メタを保存しました");

  // ── 一覧 → publish（編集元 → D1）──
  await page.goto(`${ADMIN}/issues?q=${SLUG}`);
  const row = page.locator("tr", { hasText: SLUG });
  await expect(row).toContainText("公開");
  await row.getByRole("button", { name: "配信" }).click();
  await expect(page.getByRole("status")).toContainText("publish しました");

  // ── reader(EN): 出典が引用リンクとして出る（媒体・見出し・URL・要点 EN）──
  await page.goto(`${READER}/issues/${SLUG}?lang=en`);
  await expect(page.getByText("D1 error")).toHaveCount(0);
  await expect(page.getByText("US-Japan rate gap")).toBeVisible();
  const link = page.getByRole("link", { name: new RegExp(SOURCE.title) });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", SOURCE.url);
  await expect(page.getByText(SOURCE.noteEn)).toBeVisible();

  // ── reader(JA): 要点はロケール解決され、記事見出しは原文ママ ──
  await page.goto(`${READER}/issues/${SLUG}?lang=ja`);
  await expect(page.getByText(SOURCE.noteJa)).toBeVisible();
  await expect(page.getByText(SOURCE.title)).toBeVisible();
});
