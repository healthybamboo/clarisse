import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// PR #44: reader の D1 データアクセス（lib）+ home loader 実データ化を示す使い捨て e2e。
// admin で publish（編集元 → D1）した記事が、reader トップに実データ（i18n 解決済み）で
// 現れることを通しで確認する。レビュアーは録画を見るだけで #22 の成果を確認できる。

const ADMIN = "http://localhost:8787";
const READER = "http://localhost:4321";
const CATEGORY_ID = "c-e2e-44";
const ISSUE_ID = "issue-e2e-44";
const SLUG = "e2e-reader-44";
const TITLE_EN = "Reader slice 44";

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
    // 公開済みカテゴリを用意（冪等）。reader のカードに categoryName として出る。
    await conn.query(
      `INSERT INTO categories (id, slug, name, color_token, publish_status)
       VALUES (?, ?, ?, ?, 'PUBLISHED')
       ON DUPLICATE KEY UPDATE publish_status = VALUES(publish_status)`,
      [CATEGORY_ID, "econ-e2e-44", JSON.stringify({ en: "Economy", ja: "経済" }), "cat-economy"],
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
    title: { en: TITLE_EN, ja: "リーダースライス44" },
    lead: { en: "lead", ja: "リード" },
    status: "PUBLISHED",
    publishedAt: "2026-07-16T00:00:00Z",
    causalMap: {
      nodes: [
        {
          id: "n-e2e44-focal",
          position: "FOCAL",
          title: { en: "Focal", ja: "焦点" },
          description: { en: "", ja: "" },
          confidence: 90,
          label: "FACT",
          parentId: null,
          order: 0,
        },
        {
          id: "n-e2e44-cause",
          position: "CAUSE",
          title: { en: "Rate gap", ja: "金利差" },
          description: { en: "", ja: "" },
          confidence: 66,
          label: "FACT",
          parentId: "n-e2e44-focal",
          order: 1,
        },
      ],
      edges: [
        { id: "e-e2e44-1", fromNodeId: "n-e2e44-cause", toNodeId: "n-e2e44-focal", weight: 0.7 },
      ],
    },
  });
}

test("PR #44: admin で publish した記事が reader トップに実データ表示される", async ({ page }) => {
  // admin: 作成 → publish（編集元 → D1）
  await page.goto(`${ADMIN}/issues/new`);
  await page.fill("textarea[name=payload]", issuePayload());
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".flash")).toContainText("created");
  await page.locator("tr", { hasText: SLUG }).getByRole("button", { name: "Publish" }).click();
  await expect(page.locator(".flash")).toContainText("published");

  // reader: トップに実データ（i18n=en 解決済みのタイトル・カテゴリ・代表確率）が現れる
  await page.goto(`${READER}/`);
  const card = page.locator("li", { hasText: TITLE_EN });
  await expect(card).toBeVisible();
  await expect(card).toContainText("Economy");
  await expect(card).toContainText("cause 66%");
  // 記事詳細への導線は slug ベース
  await expect(card.getByRole("link", { name: TITLE_EN })).toHaveAttribute(
    "href",
    `/issues/${SLUG}`,
  );
});
