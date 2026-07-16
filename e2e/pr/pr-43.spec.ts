import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// PR #43: admin の最小オーサリングUI（作成 / 一覧 / 編集 / publish）が実際に動くことを示す使い捨て e2e。
// 証票として残す。Issue は categories への FK があるため、事前に公開済みカテゴリを 1 件 seed する
// （#25 の seed が入るまでの当面の用意）。publish はローカル D1（web の .wrangler/state）へ届く。

const ADMIN = "http://localhost:8787";
const CATEGORY_ID = "c-e2e-43";
const ISSUE_ID = "issue-e2e-43";
const BAD_ID = "issue-e2e-43-bad";

async function connect() {
  return mysql.createConnection({
    host: process.env.MARIADB_HOST ?? "127.0.0.1",
    port: Number(process.env.MARIADB_PORT ?? 3307),
    user: process.env.MARIADB_USER ?? "clarisse",
    password: process.env.MARIADB_PASSWORD ?? "clarisse",
    database: process.env.MARIADB_DATABASE ?? "clarisse_admin",
  });
}

async function cleanIssue(conn: mysql.Connection, id: string): Promise<void> {
  await conn.query("DELETE FROM causal_edges WHERE causal_map_id = ?", [id]);
  await conn.query("DELETE FROM causal_nodes WHERE causal_map_id = ?", [id]);
  await conn.query("DELETE FROM causal_maps WHERE topic_id = ?", [id]);
  await conn.query("DELETE FROM issues WHERE id = ?", [id]);
}

test.beforeAll(async () => {
  const conn = await connect();
  try {
    await cleanIssue(conn, ISSUE_ID);
    await cleanIssue(conn, BAD_ID);
    // 公開済みカテゴリを用意（冪等）
    await conn.query(
      `INSERT INTO categories (id, slug, name, color_token, publish_status)
       VALUES (?, ?, ?, ?, 'PUBLISHED')
       ON DUPLICATE KEY UPDATE publish_status = VALUES(publish_status)`,
      [CATEGORY_ID, "econ-e2e-43", JSON.stringify({ en: "Economy", ja: "経済" }), "cat-economy"],
    );
  } finally {
    await conn.end();
  }
});

function issuePayload(): string {
  return JSON.stringify({
    id: ISSUE_ID,
    slug: "e2e-issue-43",
    categoryId: CATEGORY_ID,
    title: { en: "E2E issue 43", ja: "E2E課題43" },
    lead: { en: "lead", ja: "リード" },
    status: "PUBLISHED",
    publishedAt: "2026-07-15T00:00:00Z",
    causalMap: {
      // ノード ID はグローバル一意（PK）。他テストと衝突しないよう prefix する。
      nodes: [
        {
          id: "n-e2e43-focal",
          position: "FOCAL",
          title: { en: "Focal", ja: "焦点" },
          description: { en: "", ja: "" },
          confidence: 88,
          label: "FACT",
          parentId: null,
          order: 0,
        },
        {
          id: "n-e2e43-cause",
          position: "CAUSE",
          title: { en: "Rate gap", ja: "金利差" },
          description: { en: "", ja: "" },
          confidence: 72,
          label: "FACT",
          parentId: "n-e2e43-focal",
          order: 1,
        },
      ],
      edges: [
        { id: "e-e2e43-1", fromNodeId: "n-e2e43-cause", toNodeId: "n-e2e43-focal", weight: 0.7 },
      ],
    },
  });
}

test("PR #43: オーサリングUIで Issue を作成→一覧表示→D1 へ publish できる", async ({ page }) => {
  // 作成（JSON エディタ）
  await page.goto(`${ADMIN}/issues/new`);
  await page.fill("textarea[name=payload]", issuePayload());
  await page.getByRole("button", { name: "Save" }).click();

  // 一覧に反映（flash + 行）
  await expect(page).toHaveURL(/\/issues/);
  await expect(page.locator(".flash")).toContainText("created");
  const row = page.locator("tr", { hasText: "e2e-issue-43" });
  await expect(row).toBeVisible();
  await expect(row).toContainText("PUBLISHED");

  // 編集画面は入力 JSON をプリフィルする
  await row.getByRole("link", { name: "Edit" }).click();
  await expect(page.locator("textarea[name=payload]")).toContainText("e2e-issue-43");
  await page.goBack();

  // publish（編集元 → D1）→ flash が published
  await page
    .locator("tr", { hasText: "e2e-issue-43" })
    .getByRole("button", { name: "Publish" })
    .click();
  await expect(page.locator(".flash")).toContainText("published");
});

test("PR #43: 不正な Issue（焦点ノード無し）は 400 でドメインエラーを表示する", async ({
  page,
}) => {
  await page.goto(`${ADMIN}/issues/new`);
  const bad = JSON.stringify({
    id: BAD_ID,
    slug: "e2e-bad-43",
    categoryId: CATEGORY_ID,
    title: { en: "x", ja: "x" },
    lead: { en: "", ja: "" },
    status: "DRAFT",
    publishedAt: null,
    causalMap: {
      nodes: [
        {
          id: "n-e2e43-bad",
          position: "CAUSE",
          title: { en: "x", ja: "x" },
          description: { en: "", ja: "" },
          confidence: 50,
          label: "FACT",
          parentId: null,
          order: 0,
        },
      ],
      edges: [],
    },
  });
  await page.fill("textarea[name=payload]", bad);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".error")).toContainText("focal-count");
});
