import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// PR #67: 意見マップの AI 生成 → 配信。AI 生成そのものは Anthropic キーが要り CI では動かせないので、
// ここでは「seed 済みの意見マップ（下書き）を admin の配信ボタンで publish → D1 に反映される」までを
// 貫通で録画する（＝新規の repository / publish ユースケース / projector 経路の確認）。
// 生成画面が Anthropic 未設定時に注意書きを出すことも合わせて確認する。証票として残す使い捨て e2e。

const ADMIN = "http://localhost:8787";
const STAMP = Date.now();
const SLUG = `pr67-topic-${STAMP}`;
const CATEGORY_ID = `cat-pr67-${STAMP}`;
const REGION_ID = `region-pr67-${STAMP}`;
const OUTLET_ID = `outlet-pr67-${STAMP}`;
const ISSUE_ID = `issue-pr67-${STAMP}`;
const OPINION_ID = `om-pr67-${STAMP}`;
const STANCE_ID = `stance-pr67-${STAMP}`;
const QUESTION = `円安をどう評価すべきか？（PR67-${STAMP}）`;
const ONE_LINE = "家計の負担が重い。";

const webCwd = resolve(dirname(fileURLToPath(import.meta.url)), "../../apps/web");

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

/**
 * ローカル D1 に SQL を流す（reader の配信キャッシュ。wrangler 経由）。
 * @param sql - 実行する SQL（複数文は `;` 区切り）。
 * @returns wrangler の標準出力。
 */
function d1(sql: string): string {
  return execFileSync(
    "npx",
    ["wrangler", "d1", "execute", "clarisse", "--local", "--command", sql, "--yes", "--json"],
    { cwd: webCwd, encoding: "utf8" },
  );
}

test.beforeAll(async () => {
  const conn = await connect();
  try {
    await conn.query(
      `INSERT INTO categories (id, slug, name, color_token, publish_status)
       VALUES (?, ?, ?, ?, 'PUBLISHED')`,
      [CATEGORY_ID, `econ-${STAMP}`, JSON.stringify({ en: "Economy", ja: "経済" }), "--cat-econ"],
    );
    await conn.query("INSERT INTO regions (id, code, name) VALUES (?, ?, ?)", [
      REGION_ID,
      `P${String(STAMP).slice(-5)}`,
      JSON.stringify({ en: "Japan", ja: "日本" }),
    ]);
    await conn.query(
      `INSERT INTO outlets (id, slug, name, type, publish_status)
       VALUES (?, ?, ?, 'NEWSPAPER', 'PUBLISHED')`,
      [OUTLET_ID, `kurashi-${STAMP}`, JSON.stringify({ en: "Kurashi News", ja: "くらし新報" })],
    );
    await conn.query(
      `INSERT INTO issues (id, slug, category_id, title, lead, publish_status, published_at)
       VALUES (?, ?, ?, ?, ?, 'PUBLISHED', '2026-07-24T00:00:00Z')`,
      [
        ISSUE_ID,
        SLUG,
        CATEGORY_ID,
        JSON.stringify({ en: "Weak yen", ja: "円安" }),
        JSON.stringify({ en: "lead", ja: "リード" }),
      ],
    );
    await conn.query(
      `INSERT INTO opinion_maps (id, topic_id, region_id, question, left_pole, right_pole, publish_status)
       VALUES (?, ?, ?, ?, ?, ?, 'DRAFT')`,
      [
        OPINION_ID,
        ISSUE_ID,
        REGION_ID,
        JSON.stringify({ en: "How to judge the weak yen?", ja: QUESTION }),
        JSON.stringify({ en: "Should correct", ja: "是正すべき" }),
        JSON.stringify({ en: "Accept it", ja: "容認する" }),
      ],
    );
    await conn.query(
      `INSERT INTO stances (id, opinion_map_id, media_outlet_id, position_value, bucket, one_line, source_url)
       VALUES (?, ?, ?, -0.8, 'LEFT', ?, 'https://example.com/pr67')`,
      [STANCE_ID, OPINION_ID, OUTLET_ID, JSON.stringify({ en: "Households hurt.", ja: ONE_LINE })],
    );
  } finally {
    await conn.end();
  }

  // 配信先（D1）: p_opinion_map.topic_id は p_topic を参照するので、最小のトピックを配信キャッシュに置く。
  d1(
    `INSERT OR REPLACE INTO p_category (id, slug, name, color_token) VALUES ('${CATEGORY_ID}', 'econ-${STAMP}', '{"en":"Economy","ja":"経済"}', '--cat-econ');` +
      `INSERT OR REPLACE INTO p_topic (id, slug, category_id, title, lead, published_at) VALUES ('${ISSUE_ID}', '${SLUG}', '${CATEGORY_ID}', '{"en":"Weak yen","ja":"円安"}', '{"en":"lead","ja":"リード"}', '2026-07-24T00:00:00Z');`,
  );
});

test.afterAll(async () => {
  const conn = await connect();
  try {
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");
    await conn.query("DELETE FROM stances WHERE opinion_map_id = ?", [OPINION_ID]);
    await conn.query("DELETE FROM opinion_maps WHERE id = ?", [OPINION_ID]);
    await conn.query("DELETE FROM issues WHERE id = ?", [ISSUE_ID]);
    await conn.query("DELETE FROM outlets WHERE id = ?", [OUTLET_ID]);
    await conn.query("DELETE FROM regions WHERE id = ?", [REGION_ID]);
    await conn.query("DELETE FROM categories WHERE id = ?", [CATEGORY_ID]);
    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
  } finally {
    await conn.end();
  }
  d1(
    `DELETE FROM v_opinion_stance WHERE opinion_map_id = '${OPINION_ID}';` +
      `DELETE FROM v_contested_point WHERE opinion_map_id = '${OPINION_ID}';` +
      `DELETE FROM p_stance WHERE opinion_map_id = '${OPINION_ID}';` +
      `DELETE FROM p_opinion_map WHERE id = '${OPINION_ID}';` +
      `DELETE FROM p_topic WHERE id = '${ISSUE_ID}';` +
      `DELETE FROM p_category WHERE id = '${CATEGORY_ID}';`,
  );
});

test("PR #67: seed 済み意見マップを admin から配信 → D1 に立場が反映される", async ({ page }) => {
  // ── 生成画面: このトピックの意見マップに下書きが並び、Anthropic 未設定の注意書きが出る ──
  await page.goto(`${ADMIN}/opinion-maps/generate?topicId=${ISSUE_ID}`);
  await expect(page.getByRole("heading", { name: "AI で意見マップを作る" })).toBeVisible();
  await expect(page.getByText(/Anthropic の API キーが必要/)).toBeVisible();
  await expect(page.getByText(QUESTION)).toBeVisible();

  // ── 配信ボタンで publish（編集元 → D1）──
  await page.getByRole("button", { name: "配信" }).first().click();
  await expect(page.getByText("配信しました")).toBeVisible();

  // ── D1: v_opinion_stance に立場が反映される（媒体名・一言・URL がデノーマライズ済み）──
  const out = d1(
    `SELECT one_line, source_url, outlet_name, bucket FROM v_opinion_stance WHERE opinion_map_id = '${OPINION_ID}';`,
  );
  expect(out).toContain(ONE_LINE);
  expect(out).toContain("https://example.com/pr67");
  expect(out).toContain("くらし新報");
  expect(out).toContain("LEFT");
});
