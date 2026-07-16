import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// PR #45: ニューストップ（実データ＋Ember & Paper デザイン）の使い捨て e2e。
// admin で publish → reader トップにマストヘッド＋実データ（i18n=en/ja 解決済み）が現れることを
// 通しで確認する。レビュアーは録画を見るだけで #23 の成果を確認できる。

const ADMIN = "http://localhost:8787";
const READER = "http://localhost:4321";
const CATEGORY_ID = "c-e2e-45";
const ISSUE_ID = "issue-e2e-45";
const SLUG = "e2e-top-45";
const TITLE_EN = "Top slice 45";
const TITLE_JA = "トップスライス45";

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
    await conn.query("DELETE FROM causal_edges WHERE causal_map_id = ?", [ISSUE_ID]);
    await conn.query("DELETE FROM causal_nodes WHERE causal_map_id = ?", [ISSUE_ID]);
    await conn.query("DELETE FROM causal_maps WHERE topic_id = ?", [ISSUE_ID]);
    await conn.query("DELETE FROM issues WHERE id = ?", [ISSUE_ID]);
    await conn.query(
      `INSERT INTO categories (id, slug, name, color_token, publish_status)
       VALUES (?, ?, ?, ?, 'PUBLISHED')
       ON DUPLICATE KEY UPDATE publish_status = VALUES(publish_status)`,
      [CATEGORY_ID, "world-e2e-45", JSON.stringify({ en: "World", ja: "海外" }), "cat-world"],
    );
  } finally {
    await conn.end();
  }
});

function issuePayload(): string {
  return JSON.stringify({
    id: ISSUE_ID,
    slug: SLUG,
    categoryId: CATEGORY_ID,
    title: { en: TITLE_EN, ja: TITLE_JA },
    lead: { en: "lead", ja: "リード" },
    status: "PUBLISHED",
    // 新しめの公開日時にして一覧の先頭（hero 候補）に来やすくする。
    publishedAt: "2026-07-16T09:00:00Z",
    causalMap: {
      nodes: [
        {
          id: "n-e2e45-focal",
          position: "FOCAL",
          title: { en: "Focal", ja: "焦点" },
          description: { en: "", ja: "" },
          confidence: 91,
          label: "FACT",
          parentId: null,
          order: 0,
        },
        {
          id: "n-e2e45-cause",
          position: "CAUSE",
          title: { en: "Trigger", ja: "引き金" },
          description: { en: "", ja: "" },
          confidence: 70,
          label: "FACT",
          parentId: "n-e2e45-focal",
          order: 1,
        },
      ],
      edges: [
        { id: "e-e2e45-1", fromNodeId: "n-e2e45-cause", toNodeId: "n-e2e45-focal", weight: 0.7 },
      ],
    },
  });
}

test("PR #45: publish した記事が新デザインのトップに実データ表示される（EN/JA）", async ({
  page,
}) => {
  // admin: 作成 → publish（編集元 → D1）
  await page.goto(`${ADMIN}/issues/new`);
  await page.fill("textarea[name=payload]", issuePayload());
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".flash")).toContainText("created");
  await page.locator("tr", { hasText: SLUG }).getByRole("button", { name: "Publish" }).click();
  await expect(page.locator(".flash")).toContainText("published");

  // reader トップ（EN）: マストヘッド＋実データ（en タイトル・カテゴリ）＋D1 エラー無し
  await page.goto(`${READER}/`);
  await expect(page.getByRole("banner").getByText("Clarisse")).toBeVisible();
  await expect(page.getByText("D1 error")).toHaveCount(0);
  await expect(page.getByText(TITLE_EN).first()).toBeVisible();
  await expect(page.getByText("World").first()).toBeVisible();

  // reader トップ（JA）: ?lang=ja で日本語に解決される
  await page.goto(`${READER}/?lang=ja`);
  await expect(page.getByText(TITLE_JA).first()).toBeVisible();
  await expect(page.getByText("海外").first()).toBeVisible();
});
