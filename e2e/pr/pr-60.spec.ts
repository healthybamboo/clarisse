import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// PR #60: 因果マップ編集の表示崩れ・文言・説明欄タブと、publish 失敗の修正。
// 「下書き作成 → 入れ子ノードでツリー線が出る → 注目ノードにメタ文言が無い → インスペクタの日英 CSS
// タブが両言語を保持して保存できる → local publish が成功する」を実操作で通す（動画に残る）。
// remote publish（D1 REST API）は有効な Cloudflare 認証が要るので CI では通せない（ユニットテストで担保）。

const ADMIN = "http://localhost:8787";
const STAMP = Date.now();
const ISSUE_SLUG = `pr60-issue-${STAMP}`;
const CATEGORY_ID = "cat-pr60";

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

// イシューはカテゴリを必ず参照するので、空の DB でも回るよう公開済みカテゴリを 1 件用意する。
test.beforeAll(async () => {
  const conn = await connect();
  try {
    await conn.query(
      `INSERT INTO categories (id, slug, name, color_token, publish_status)
       VALUES (?, ?, ?, ?, 'PUBLISHED')
       ON DUPLICATE KEY UPDATE publish_status = VALUES(publish_status)`,
      [CATEGORY_ID, "econ-pr60", JSON.stringify({ en: "Economy", ja: "経済" }), "--cat-econ"],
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
      await conn.query("DELETE FROM causal_edges WHERE causal_map_id = ?", [mapId]);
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

test("PR #60: ツリー線・非メタ文言・日英タブ・publish 成功を確認する", async ({ page }) => {
  // ── 下書きを作る（焦点ノードが 1 つできる）──
  await page.goto(`${ADMIN}/issues/new`);
  await page.fill('input[name="slug"]', ISSUE_SLUG);
  await page.fill('input[name="titleEn"]', "PR60 fixes");
  await page.fill('input[name="titleJa"]', "PR60 の修正");
  await page.fill('textarea[name="leadEn"]', "Tree lines, wording, tabs, and publish.");
  await page.fill('textarea[name="leadJa"]', "ツリー線・文言・タブ・publish。");
  await page.selectOption('select[name="categoryId"]', CATEGORY_ID);
  await page.click('button[type="submit"]');
  await expect(page.getByRole("status")).toContainText("下書きを作成しました");

  // ── 注目ノードにメタ的な文言（role: focus 等）が無い ──
  await expect(page.locator(".focusband")).toContainText("原因と未来が集まる");
  await expect(page.locator(".focusband")).not.toContainText("role");

  const inspector = page.locator(".inspector");

  // ── 親になる原因ノードを 1 件（最上位）──
  await page.getByRole("button", { name: "＋ 原因を追加" }).click();
  await expect(inspector).toContainText("ノード詳細");
  await inspector.locator('input[name="titleJa"]').fill("親の原因");
  await inspector.locator(".langtabs-tab--en").click();
  await inspector.locator('input[name="titleEn"]').fill("Parent cause");
  await inspector.locator(".langtabs-tab--ja").click();
  await page.getByRole("button", { name: "ノードを保存" }).click();
  await expect(page.getByRole("status")).toContainText("ノードを保存しました");

  // ── 子の原因ノード（親＝親の原因）を足すと入れ子になり、ツリー線（.nlist.sub）が出る ──
  await page.getByRole("button", { name: "＋ 原因を追加" }).click();
  await expect(inspector).toContainText("ノード詳細");
  await inspector.locator('input[name="titleJa"]').fill("子の原因");
  await inspector.locator('select[name="parentId"]').selectOption({ label: "親の原因" });

  // ── インスペクタの日英 CSS タブ: 既定は日本語パネルが見え、英語パネルは隠れている ──
  await expect(inspector.locator(".langtabs-panel--ja")).toBeVisible();
  await expect(inspector.locator(".langtabs-panel--en")).toBeHidden();
  await inspector.locator('textarea[name="descriptionJa"]').fill("日本語の説明メモ");

  // 英語タブへ切り替えると英語パネルが見え、日本語パネルは隠れる（ナビゲーションではない＝入力は消えない）。
  await inspector.locator(".langtabs-tab--en").click();
  await expect(inspector.locator(".langtabs-panel--en")).toBeVisible();
  await expect(inspector.locator(".langtabs-panel--ja")).toBeHidden();
  await inspector.locator('input[name="titleEn"]').fill("Child cause");
  await inspector.locator('textarea[name="descriptionEn"]').fill("English description note");

  // 日本語タブへ戻しても、さきほど入れた日本語の入力は残っている。
  await inspector.locator(".langtabs-tab--ja").click();
  await expect(inspector.locator('textarea[name="descriptionJa"]')).toHaveValue("日本語の説明メモ");
  await page.getByRole("button", { name: "ノードを保存" }).click();
  await expect(page.getByRole("status")).toContainText("ノードを保存しました");

  // ── 入れ子ができ、ツリー線コンテナ（.nlist.sub）が描かれている ──
  await expect(page.locator(".nlist.sub")).toBeVisible();
  await expect(page.locator(".ncard", { hasText: "子の原因" })).toBeVisible();

  // ── 1 回の保存で日英どちらも DB に入っている（タブ切り替えで消えていない）──
  const conn = await connect();
  try {
    const [rows] = await conn.query<mysql.RowDataPacket[]>(
      `SELECT JSON_UNQUOTE(JSON_EXTRACT(n.description, '$.ja')) AS ja,
              JSON_UNQUOTE(JSON_EXTRACT(n.description, '$.en')) AS en
         FROM causal_nodes n
         JOIN causal_maps cm ON cm.id = n.causal_map_id
         JOIN issues i ON i.id = cm.topic_id
        WHERE i.slug = ? AND JSON_UNQUOTE(JSON_EXTRACT(n.title, '$.ja')) = ?`,
      [ISSUE_SLUG, "子の原因"],
    );
    expect(rows[0]?.ja).toBe("日本語の説明メモ");
    expect(rows[0]?.en).toBe("English description note");
  } finally {
    await conn.end();
  }

  // ── メタで公開状態にする（publish は公開済みのイシューだけを配信する）──
  await page.getByRole("link", { name: "メタ" }).click();
  await page.selectOption('select[name="status"]', "PUBLISHED");
  await page.getByRole("button", { name: "メタを保存" }).click();
  await expect(page.getByRole("status")).toContainText("メタを保存しました");

  // ── local publish が成功する（wrangler --local。ENOENT で落ちない）──
  await page.getByRole("button", { name: "配信キャッシュへ publish" }).click();
  await expect(page.getByRole("status")).toContainText("publish しました");
});
