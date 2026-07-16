import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// 本流回帰: admin で作成 → publish（編集元 → D1）→ reader に因果マップが反映される、を貫通する。
// データを永続化してフローを通す（使い捨てではなくリポジトリに残す回帰）。web プロジェクト
// （baseURL=reader）で動くので admin へはフル URL で遷移する。

const ADMIN = "http://localhost:8787";
const CATEGORY_ID = "cat-regression";
const ISSUE_ID = "issue-regression-flow";
const SLUG = "regression-flow";
const TITLE = "Regression flow topic";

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
    // 因果ノードは parent_id が自己参照 FK。入れ子の一括 DELETE 用に FK チェックを一時的に外す。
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
      [CATEGORY_ID, "econ-regression", JSON.stringify({ en: "Economy", ja: "経済" }), "--cat-econ"],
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
    description: { en: "Detail for this node.", ja: "このノードの説明です。" },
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
    title: { en: TITLE, ja: "回帰フローのトピック" },
    // lead はノード見出しと重複しない文言にする（reader 側 getByText の取り違えを避ける）。
    lead: {
      en: "An end-to-end path from authoring to the reader.",
      ja: "編集から reader までの一気通貫。",
    },
    status: "PUBLISHED",
    publishedAt: "2026-07-16T12:00:00Z",
    causalMap: {
      nodes: [
        node("reg-focal", "FOCAL", { en: "Focal", ja: "焦点" }, 90, "FACT", null, 0),
        node("reg-c1", "CAUSE", { en: "Primary driver", ja: "主因" }, 78, "FACT", "reg-focal", 0),
        node(
          "reg-c1a",
          "CAUSE",
          { en: "Underlying factor", ja: "背景要因" },
          66,
          "BACKGROUND",
          "reg-c1",
          0,
        ),
        node(
          "reg-c2",
          "CAUSE",
          { en: "Contested angle", ja: "異論のある見方" },
          30,
          "DISPUTED",
          "reg-focal",
          1,
        ),
        node(
          "reg-f1",
          "FUTURE",
          { en: "Likely consequence", ja: "予想される帰結" },
          72,
          "PREDICTION",
          "reg-focal",
          2,
        ),
        node(
          "reg-f1a",
          "FUTURE",
          { en: "Knock-on effect", ja: "波及的な影響" },
          60,
          "PREDICTION",
          "reg-f1",
          3,
        ),
      ],
      edges: [
        { id: "reg-e1", fromNodeId: "reg-c1", toNodeId: "reg-focal", weight: 0.8 },
        { id: "reg-e2", fromNodeId: "reg-c1a", toNodeId: "reg-c1", weight: 0.6 },
        { id: "reg-e3", fromNodeId: "reg-c2", toNodeId: "reg-focal", weight: 0.3 },
        { id: "reg-e4", fromNodeId: "reg-focal", toNodeId: "reg-f1", weight: 0.7 },
        { id: "reg-e5", fromNodeId: "reg-f1", toNodeId: "reg-f1a", weight: 0.5 },
      ],
    },
  });
}

test("本流: admin 作成 → publish → reader に因果マップが反映される", async ({ page }) => {
  // admin: 作成（JSON エディタ）→ 一覧反映 → publish（編集元 → D1）
  await page.goto(`${ADMIN}/issues/new`);
  await page.fill("textarea[name=payload]", issuePayload());
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".flash")).toContainText("created");
  const row = page.locator("tr", { hasText: SLUG });
  await expect(row).toContainText("PUBLISHED");
  await row.getByRole("button", { name: "Publish" }).click();
  await expect(page.locator(".flash")).toContainText("published");

  // reader: トップにカードが出る（baseURL=reader なので相対 URL）
  await page.goto("/");
  await expect(page.getByText(TITLE).first()).toBeVisible();
  await expect(page.getByText("D1 error")).toHaveCount(0);

  // reader: 因果マップに入れ子の原因・諸説あり・未来が反映される
  await page.goto(`/issues/${SLUG}`);
  await expect(page.getByText("Underlying factor")).toBeVisible(); // 入れ子の子（原因）
  await expect(page.getByText("Contested angle")).toBeVisible(); // 諸説あり
  await expect(page.getByText("Likely consequence")).toBeVisible(); // 未来
  await expect(page.getByText("Knock-on effect")).toBeVisible(); // 入れ子の子（未来）
});
