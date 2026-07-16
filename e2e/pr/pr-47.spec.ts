import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// PR #47: 因果マップページ（MVP の主役）の使い捨て e2e。admin でリッチな因果マップ（入れ子の
// 原因・諸説あり・複数の未来）を publish → トップから導線 → /issues/[slug] にツリー描画される
// ことを EN/JA で確認する。レビュアーは録画を見るだけで #24 の成果を確認できる。

const ADMIN = "http://localhost:8787";
const READER = "http://localhost:4321";
const CATEGORY_ID = "c-e2e-47";
const ISSUE_ID = "issue-e2e-47";
const SLUG = "e2e-map-47";
const TITLE_EN = "Causal map 47";
const TITLE_JA = "因果マップ47";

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
    // 因果ノードは parent_id が自己参照 FK。入れ子を一括 DELETE すると順序で FK に触れるため、
    // クリーンアップ中だけ FK チェックを外す（seed 掃除用途）。
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");
    await conn.query("DELETE FROM causal_edges WHERE causal_map_id = ?", [ISSUE_ID]);
    await conn.query("DELETE FROM causal_nodes WHERE causal_map_id = ?", [ISSUE_ID]);
    await conn.query("DELETE FROM causal_maps WHERE topic_id = ?", [ISSUE_ID]);
    await conn.query("DELETE FROM issues WHERE id = ?", [ISSUE_ID]);
    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
    await conn.query(
      `INSERT INTO categories (id, slug, name, color_token, publish_status)
       VALUES (?, ?, ?, ?, 'PUBLISHED')
       ON DUPLICATE KEY UPDATE publish_status = VALUES(publish_status)`,
      [CATEGORY_ID, "econ-e2e-47", JSON.stringify({ en: "Economy", ja: "経済" }), "cat-economy"],
    );
  } finally {
    await conn.end();
  }
});

function node(
  id: string,
  position: string,
  title: { en: string; ja: string },
  confidence: number,
  label: string,
  parentId: string | null,
  order: number,
) {
  return {
    id,
    position,
    title,
    // タイトルを含めない汎用説明（getByText(title) が説明にも当たって strict 違反になるのを避ける）。
    description: { en: "Background detail for this node.", ja: "このノードの補足説明です。" },
    confidence,
    label,
    parentId,
    order,
  };
}

function issuePayload(): string {
  return JSON.stringify({
    id: ISSUE_ID,
    slug: SLUG,
    categoryId: CATEGORY_ID,
    title: { en: TITLE_EN, ja: TITLE_JA },
    lead: { en: "A rich causal map for the reader.", ja: "リーダー向けのリッチな因果マップ。" },
    status: "PUBLISHED",
    publishedAt: "2026-07-16T10:00:00Z",
    causalMap: {
      nodes: [
        node("n47-focal", "FOCAL", { en: "Focal 47", ja: "焦点47" }, 90, "FACT", null, 0),
        node(
          "n47-c1",
          "CAUSE",
          { en: "Rate gap widens", ja: "金利差拡大" },
          78,
          "FACT",
          "n47-focal",
          0,
        ),
        node(
          "n47-c1a",
          "CAUSE",
          { en: "US rates stay high", ja: "米金利高止まり" },
          66,
          "BACKGROUND",
          "n47-c1",
          0,
        ),
        node(
          "n47-c2",
          "CAUSE",
          { en: "Speculative selling", ja: "投機的売り" },
          30,
          "DISPUTED",
          "n47-focal",
          1,
        ),
        node(
          "n47-f1",
          "FUTURE",
          { en: "Import prices rise", ja: "輸入物価高" },
          72,
          "PREDICTION",
          "n47-focal",
          2,
        ),
        node(
          "n47-f2",
          "FUTURE",
          { en: "Exports gain", ja: "輸出に追い風" },
          55,
          "PREDICTION",
          "n47-focal",
          3,
        ),
      ],
      edges: [
        { id: "e47-1", fromNodeId: "n47-c1", toNodeId: "n47-focal", weight: 0.8 },
        { id: "e47-2", fromNodeId: "n47-c1a", toNodeId: "n47-c1", weight: 0.6 },
        { id: "e47-3", fromNodeId: "n47-c2", toNodeId: "n47-focal", weight: 0.3 },
        { id: "e47-4", fromNodeId: "n47-focal", toNodeId: "n47-f1", weight: 0.7 },
        { id: "e47-5", fromNodeId: "n47-focal", toNodeId: "n47-f2", weight: 0.5 },
      ],
    },
  });
}

test("PR #47: publish→トップから導線→因果マップがツリー描画される（EN/JA）", async ({ page }) => {
  // admin: 作成 → publish（編集元 → D1）
  await page.goto(`${ADMIN}/issues/new`);
  await page.fill("textarea[name=payload]", issuePayload());
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".flash")).toContainText("created");
  await page.locator("tr", { hasText: SLUG }).getByRole("button", { name: "Publish" }).click();
  await expect(page.locator(".flash")).toContainText("published");

  // トップ → 因果マップへの導線（記事の href をたどる）
  await page.goto(`${READER}/`);
  await page.locator(`a[href="/issues/${SLUG}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`/issues/${SLUG}$`));

  // 焦点＋原因ツリー（入れ子）＋諸説あり＋未来ツリーが描画される（en）
  await expect(page.getByText(TITLE_EN).first()).toBeVisible();
  await expect(page.getByText("Rate gap widens")).toBeVisible();
  await expect(page.getByText("US rates stay high")).toBeVisible(); // 入れ子の子ノード
  await expect(page.getByText("Speculative selling")).toBeVisible(); // 諸説あり
  await expect(page.getByText("Import prices rise")).toBeVisible(); // 未来
  await expect(page.getByText("Exports gain")).toBeVisible();
  await expect(page.getByText("78%")).toBeVisible(); // 確信度

  // JA: 見出しと認識ラベルが日本語に解決される
  await page.goto(`${READER}/issues/${SLUG}?lang=ja`);
  await expect(page.getByText("金利差拡大")).toBeVisible();
  await expect(page.getByText("投機的売り")).toBeVisible();
  await expect(page.getByText("諸説あり")).toBeVisible(); // DISPUTED の kindLabel
});
