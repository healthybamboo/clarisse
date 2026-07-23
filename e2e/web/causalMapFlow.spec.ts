import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import mysql from "mysql2/promise";

// 本流回帰: admin で作成 → publish（編集元 → D1）→ reader に因果マップが反映される、を貫通する。
// データを永続化してフローを通す（使い捨てではなくリポジトリに残す回帰）。web プロジェクト
// （baseURL=reader）で動くので admin へはフル URL で遷移する。
// 作成は admin の構造化エディタ（メタ → 因果マップのノード/エッジ）を実際に操作して行う。

const ADMIN = "http://localhost:8787";
const CATEGORY_ID = "cat-regression";
const SLUG = "regression-flow";
const TITLE = "Regression flow topic";
const PUBLISHED_AT = "2026-07-16T12:00:00Z";

// UI を何十回も往復するので既定の 30s では足りない。
test.setTimeout(120_000);

/**
 * 前回の実行が配信キャッシュ（ローカル D1）に残した同 slug の行を消す。
 *
 * 作成を UI で行うと Issue ID は毎回新しい UUID になるため、旧 ID の `p_topic` が残っていると
 * `p_topic.slug` の UNIQUE 制約に当たる。CI は毎回まっさらなので実質ローカル再実行用の掃除。
 */
function resetPublishedTopic(): void {
  const webCwd = resolve(dirname(fileURLToPath(import.meta.url)), "../../apps/web");
  const sql = [
    `DELETE FROM v_topic_card WHERE topic_id IN (SELECT id FROM p_topic WHERE slug = '${SLUG}')`,
    `DELETE FROM p_causal_edge WHERE causal_map_id IN (SELECT id FROM p_causal_map WHERE topic_id IN (SELECT id FROM p_topic WHERE slug = '${SLUG}'))`,
    `UPDATE p_causal_node SET parent_id = NULL WHERE causal_map_id IN (SELECT id FROM p_causal_map WHERE topic_id IN (SELECT id FROM p_topic WHERE slug = '${SLUG}'))`,
    `DELETE FROM p_causal_node WHERE causal_map_id IN (SELECT id FROM p_causal_map WHERE topic_id IN (SELECT id FROM p_topic WHERE slug = '${SLUG}'))`,
    `DELETE FROM p_causal_map WHERE topic_id IN (SELECT id FROM p_topic WHERE slug = '${SLUG}')`,
    `DELETE FROM p_topic WHERE slug = '${SLUG}'`,
  ].join("; ");
  try {
    execFileSync(
      "npx",
      ["wrangler", "d1", "execute", "clarisse", "--local", "--command", sql, "--yes"],
      {
        cwd: webCwd,
        stdio: "ignore",
      },
    );
  } catch {
    // まだ 1 度も publish していない環境ではテーブルが空なので無視してよい。
  }
}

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
  resetPublishedTopic();
  const conn = await connect();
  try {
    const [rows] = await conn.query<mysql.RowDataPacket[]>(
      "SELECT cm.id AS mapId FROM causal_maps cm JOIN issues i ON i.id = cm.topic_id WHERE i.slug = ?",
      [SLUG],
    );
    const mapId = rows[0]?.mapId as string | undefined;
    // 因果ノードは parent_id が自己参照 FK。入れ子の一括 DELETE 用に FK チェックを一時的に外す。
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");
    if (mapId) {
      await conn.query("DELETE FROM causal_edges WHERE causal_map_id = ?", [mapId]);
      await conn.query("DELETE FROM causal_nodes WHERE causal_map_id = ?", [mapId]);
      await conn.query("DELETE FROM causal_maps WHERE id = ?", [mapId]);
    }
    await conn.query("DELETE FROM issues WHERE slug = ?", [SLUG]);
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

/**
 * 追加するノード 1 件の内容。
 * @property position - 追加ボタンの位置づけ（`原因` or `未来`）。
 * @property en - 英語見出し。
 * @property ja - 日本語見出し。
 * @property label - 認識ラベル（`FACT` / `BACKGROUND` / `PREDICTION` / `DISPUTED`）。
 * @property confidence - 確からしさ（0–100）。
 * @property parentJa - 親ノードの日本語見出し。最上位なら未指定。
 */
interface NodeSpec {
  position: "原因" | "未来";
  en: string;
  ja: string;
  label: string;
  confidence: number;
  parentJa?: string;
}

/**
 * 因果マップタブでノードを 1 件追加し、インスペクタで内容を埋めて保存する。
 * @param page - 操作するページ（エディタの因果マップタブを開いている前提）。
 * @param spec - 追加するノードの内容（{@link NodeSpec}）。
 */
async function addNode(page: Page, spec: NodeSpec): Promise<void> {
  const inspector = page.locator(".inspector");
  await page.getByRole("button", { name: `＋ ${spec.position}を追加` }).click();
  await expect(inspector).toContainText("ノード詳細");

  // 見出しは日本語・英語を CSS タブで切り替える。既定は日本語タブ。
  await inspector.locator('input[name="titleJa"]').fill(spec.ja);
  await inspector.locator(".langtabs-tab--en").click();
  await inspector.locator('input[name="titleEn"]').fill(spec.en);
  await inspector.locator(".langtabs-tab--ja").click();
  await inspector.locator('select[name="label"]').selectOption(spec.label);
  await inspector.locator('input[name="confidence"]').fill(String(spec.confidence));
  if (spec.parentJa) {
    await inspector.locator('select[name="parentId"]').selectOption({ label: spec.parentJa });
  }
  await page.getByRole("button", { name: "ノードを保存" }).click();
  await expect(page.getByRole("status")).toContainText("ノードを保存しました");
}

/**
 * 起点ノードを選び、インスペクタからエッジを 1 本追加する。
 * @param page - 操作するページ。
 * @param fromJa - 起点ノードの日本語見出し。焦点ノードなら `focal` を渡す。
 * @param toJa - 終点ノードの日本語見出し。
 * @param weight - リンクの強さ（0–1）。
 */
async function addEdge(page: Page, fromJa: string | "focal", toJa: string, weight: number) {
  const inspector = page.locator(".inspector");
  if (fromJa === "focal") {
    await page.locator(".focusband").click();
  } else {
    await page.locator(".ncard", { hasText: fromJa }).first().click();
  }
  await expect(inspector).toContainText("ノード詳細");
  await inspector.locator('select[name="toNodeId"]').selectOption({ label: toJa });
  await inspector.locator('input[name="weight"]').fill(String(weight));
  await inspector.getByRole("button", { name: "エッジを追加" }).click();
  await expect(page.getByRole("status")).toContainText("エッジを追加しました");
}

test("本流: admin 作成 → publish → reader に因果マップが反映される", async ({ page }) => {
  // ── admin: 構造化エディタで下書きを作る（焦点ノードが 1 つできる）──
  await page.goto(`${ADMIN}/issues/new`);
  await page.fill('input[name="slug"]', SLUG);
  await page.fill('input[name="titleEn"]', TITLE);
  await page.fill('input[name="titleJa"]', "回帰フローのトピック");
  // lead はノード見出しと重複しない文言にする（reader 側 getByText の取り違えを避ける）。
  await page.fill('textarea[name="leadEn"]', "An end-to-end path from authoring to the reader.");
  await page.fill('textarea[name="leadJa"]', "編集から reader までの一気通貫。");
  await page.selectOption('select[name="categoryId"]', CATEGORY_ID);
  await page.click('button[type="submit"]');
  await expect(page.getByRole("status")).toContainText("下書きを作成しました");

  // ── 因果マップ: 入れ子の原因・諸説あり・入れ子の未来を組み立てる ──
  await addNode(page, {
    position: "原因",
    en: "Primary driver",
    ja: "主因",
    label: "FACT",
    confidence: 78,
  });
  await addNode(page, {
    position: "原因",
    en: "Underlying factor",
    ja: "背景要因",
    label: "BACKGROUND",
    confidence: 66,
    parentJa: "主因",
  });
  await addNode(page, {
    position: "原因",
    en: "Contested angle",
    ja: "異論のある見方",
    label: "DISPUTED",
    confidence: 30,
  });
  await addNode(page, {
    position: "未来",
    en: "Likely consequence",
    ja: "予想される帰結",
    label: "PREDICTION",
    confidence: 72,
  });
  await addNode(page, {
    position: "未来",
    en: "Knock-on effect",
    ja: "波及的な影響",
    label: "PREDICTION",
    confidence: 60,
    parentJa: "予想される帰結",
  });

  // ── エッジ: 原因 → 注目 → 未来 の向きに張る ──
  await addEdge(page, "主因", "回帰フローのトピック", 0.8);
  await addEdge(page, "背景要因", "主因", 0.6);
  await addEdge(page, "異論のある見方", "回帰フローのトピック", 0.3);
  await addEdge(page, "focal", "予想される帰結", 0.7);
  await addEdge(page, "予想される帰結", "波及的な影響", 0.5);

  // ── メタ: 公開状態と公開日時を入れて保存 ──
  await page.getByRole("link", { name: "メタ" }).click();
  await page.selectOption('select[name="status"]', "PUBLISHED");
  await page.fill('input[name="publishedAt"]', PUBLISHED_AT);
  await page.getByRole("button", { name: "メタを保存" }).click();
  await expect(page.getByRole("status")).toContainText("メタを保存しました");

  // ── 一覧に反映 → publish（編集元 → D1）──
  await page.goto(`${ADMIN}/issues?q=${SLUG}`);
  const row = page.locator("tr", { hasText: SLUG });
  await expect(row).toContainText("公開");
  await row.getByRole("button", { name: "配信" }).click();
  await expect(page.getByRole("status")).toContainText("publish しました");

  // ── reader: トップにカードが出る（baseURL=reader なので相対 URL）──
  await page.goto("/");
  await expect(page.getByText(TITLE).first()).toBeVisible();
  await expect(page.getByText("D1 error")).toHaveCount(0);

  // ── reader: 因果マップに入れ子の原因・諸説あり・未来が反映される ──
  await page.goto(`/issues/${SLUG}`);
  await expect(page.getByText("Underlying factor")).toBeVisible(); // 入れ子の子（原因）
  await expect(page.getByText("Contested angle")).toBeVisible(); // 諸説あり
  await expect(page.getByText("Likely consequence")).toBeVisible(); // 未来
  await expect(page.getByText("Knock-on effect")).toBeVisible(); // 入れ子の子（未来）
});
