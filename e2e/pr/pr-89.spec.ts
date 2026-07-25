import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// PR #89: エディタで既存の事象を検索して、原因/未来としてリンクできる（共有グラフの UX）。
// 証票として残す使い捨て e2e。admin(=8787) を直接操作する（web プロジェクトの baseURL は reader なのでフル URL）。
//
// 事象はイシューをまたいで共有される（approach B / design/EVENT_GRAPH.md）。ここでは
// 「別の事象を検索 → 原因にリンク → 因果マップに足される → 再検索では重複除外」を通す。

const ADMIN = "http://localhost:8787";
const CATEGORY_ID = "cat-pr89";
const ISSUE_ID = "issue-pr89";
const ISSUE_SLUG = "pr89-link-existing";
const FOCAL_EVENT_ID = "ev-pr89-focal";
const SHARED_EVENT_ID = "ev-pr89-shared";
const SHARED_EVENT_SLUG = "ev-pr89-shared";
const SHARED_TITLE_JA = "PR89 共有事象";

test.setTimeout(60_000);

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
    // 前回の実行が残したデータを掃除（リンク → イシュー → 事象 → カテゴリの順）。
    await conn.query("DELETE FROM causal_links WHERE from_event_id = ? OR to_event_id = ?", [
      SHARED_EVENT_ID,
      FOCAL_EVENT_ID,
    ]);
    await conn.query("DELETE FROM issues WHERE id = ?", [ISSUE_ID]);
    await conn.query("DELETE FROM events WHERE id IN (?, ?)", [FOCAL_EVENT_ID, SHARED_EVENT_ID]);
    await conn.query(
      `INSERT INTO categories (id, slug, name, color_token, publish_status)
       VALUES (?, ?, ?, ?, 'PUBLISHED')
       ON DUPLICATE KEY UPDATE publish_status = VALUES(publish_status)`,
      [CATEGORY_ID, "econ-pr89", JSON.stringify({ en: "Economy", ja: "経済" }), "--cat-econ"],
    );
    // 焦点事象（このイシューの中心）と、検索対象になる別の共有事象。
    await conn.query(
      `INSERT INTO events (id, slug, title, description, confidence, epistemic_label, publish_status, occurred_at)
       VALUES (?, ?, ?, '{}', 90, 'FACT', 'DRAFT', NULL), (?, ?, ?, '{}', 66, 'FACT', 'DRAFT', NULL)`,
      [
        FOCAL_EVENT_ID,
        "ev-pr89-focal",
        JSON.stringify({ en: "PR89 focal", ja: "PR89 焦点" }),
        SHARED_EVENT_ID,
        SHARED_EVENT_SLUG,
        JSON.stringify({ en: "PR89 shared event", ja: SHARED_TITLE_JA }),
      ],
    );
    // 焦点事象を中心に据えた下書きイシュー。
    await conn.query(
      `INSERT INTO issues (id, slug, category_id, title, lead, publish_status, published_at, focal_event_id)
       VALUES (?, ?, ?, ?, '{}', 'DRAFT', NULL, ?)`,
      [
        ISSUE_ID,
        ISSUE_SLUG,
        CATEGORY_ID,
        JSON.stringify({ en: "PR89 topic", ja: "PR89 トピック" }),
        FOCAL_EVENT_ID,
      ],
    );
  } finally {
    await conn.end();
  }
});

test("既存の事象を検索して原因にリンクできる（重複は再検索で除外される）", async ({ page }) => {
  await page.goto(`${ADMIN}/issues/${ISSUE_ID}/edit?tab=causal`);

  // 検索パネルが出ている。共有事象を slug で検索する。
  const searchBox = page.getByRole("searchbox", { name: "既存の事象を検索" });
  await expect(searchBox).toBeVisible();
  await searchBox.fill("pr89-shared");
  await page.getByRole("button", { name: "検索" }).click();

  // 検索結果に共有事象が「原因/未来にリンク」つきで出る。
  await expect(page.getByText(SHARED_TITLE_JA)).toBeVisible();
  await page.getByRole("button", { name: "原因にリンク" }).first().click();

  // リンクされ、因果マップの原因側に共有事象が並ぶ。
  await expect(page.getByText("既存の事象をリンクしました")).toBeVisible();
  const causeColumn = page.locator(".nlist").first();
  await expect(causeColumn.getByText(SHARED_TITLE_JA)).toBeVisible();

  // もう一度同じ事象を検索すると、既に地図にあるので結果に出ない（重複リンクを防ぐ）。
  await searchBox.fill("pr89-shared");
  await page.getByRole("button", { name: "検索" }).click();
  await expect(page.getByText("一致する事象がありません")).toBeVisible();
});
