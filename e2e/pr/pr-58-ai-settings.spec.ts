import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// PR #58（追加分）: AI プロバイダを 3 社から選べるようにした設定画面。
// CI には API キーを置いていないので、ここで通せるのは「鍵が 1 つも無いときの見え方」まで。
// 実際の生成と保存の往復は、鍵を入れて手で確認する（PR 本文参照）。

const ADMIN = "http://localhost:8787";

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

test.afterAll(async () => {
  const conn = await connect();
  try {
    await conn.query("DELETE FROM ai_settings");
  } finally {
    await conn.end();
  }
});

test("PR #58: AI 設定画面が 3 社を並べ、鍵が無いプロバイダは選べない", async ({ page }) => {
  // ── サイドバーの「設定」に AI 設定が並ぶ ──
  await page.goto(`${ADMIN}/`);
  const sidebar = page.locator(".sidebar");
  await sidebar.locator("a", { hasText: "AI 設定" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("AI 設定");

  // ── API キーの表に 3 社が並び、CI では全て未設定 ──
  for (const [provider, envKey] of [
    ["Anthropic Claude", "ANTHROPIC_API_KEY"],
    ["OpenAI", "OPENAI_API_KEY"],
    ["Google Gemini", "GEMINI_API_KEY"],
  ]) {
    const row = page.locator("tr", { hasText: provider });
    await expect(row).toContainText(envKey);
    await expect(row).toContainText("未設定");
  }

  // ── 鍵が 1 つも無いので、保存させずに理由を出す ──
  await expect(page.getByRole("alert")).toContainText("使える AI プロバイダがありません");
  await expect(page.getByRole("button", { name: "保存" })).toBeDisabled();
  await expect(page.locator("#selection")).toBeDisabled();

  // ── 選択肢そのものは 3 社ぶん並ぶ（何が選べるようになるかが分かる） ──
  const options = page.locator("#selection option");
  await expect(options.filter({ hasText: "claude-" }).first()).toHaveCount(1);
  await expect(options.filter({ hasText: "gpt-" }).first()).toHaveCount(1);
  await expect(options.filter({ hasText: "gemini-" }).first()).toHaveCount(1);
  // 鍵の無いプロバイダのグループは選べない。
  for (const group of ["Anthropic Claude", "OpenAI", "Google Gemini"]) {
    await expect(page.locator(`optgroup[label^="${group}"]`)).toBeDisabled();
  }

  // ── 鍵が無い状態では生成の導線も出ない ──
  await page.goto(`${ADMIN}/issues`);
  await expect(page.getByRole("link", { name: "AI で作る" })).toHaveCount(0);
  await page.goto(`${ADMIN}/issues/generate`);
  await expect(page.getByRole("status")).toContainText("AI 生成は無効です");
});
