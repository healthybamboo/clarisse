import { expect, test } from "@playwright/test";
import mysql from "mysql2/promise";

// PR #58（追加分）: AI プロバイダを 3 社から選べる設定画面と、API キーの登録（暗号化して DB 保存）。
// 「キーを登録 → 使えるようになる → 削除 → 使えなくなる」の一周と、DB に平文が入らないことを通す。
// 実際の生成（外部 API を叩く）はここでは通せない。鍵を入れて手で確認する（PR 本文参照）。

const ADMIN = "http://localhost:8787";
/** 登録に使うダミーキー（形だけ本物っぽい長さ。外部 API は叩かない）。 */
const DUMMY_KEY = "sk-e2e-dummy-key-0123456789-abcd";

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

test.beforeAll(async () => {
  const conn = await connect();
  try {
    await conn.query("DELETE FROM ai_settings");
    await conn.query("DELETE FROM ai_credentials");
  } finally {
    await conn.end();
  }
});

test.afterAll(async () => {
  const conn = await connect();
  try {
    await conn.query("DELETE FROM ai_settings");
    await conn.query("DELETE FROM ai_credentials");
  } finally {
    await conn.end();
  }
});

test("PR #58: API キーを画面から登録すると AI が使えるようになり、削除すると戻る", async ({
  page,
}) => {
  // ── サイドバーの「設定」に AI 設定が並ぶ ──
  await page.goto(`${ADMIN}/`);
  const sidebar = page.locator(".sidebar");
  await sidebar.locator("a", { hasText: "AI 設定" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("AI 設定");

  // ── 鍵が 1 つも無い状態: 3 社とも「未設定」で、モデルは選ばせない ──
  const keyPanel = page.locator(".panel", { hasText: "API キー" });
  for (const provider of ["Anthropic Claude", "OpenAI", "Google Gemini"]) {
    await expect(keyPanel.locator(".field", { hasText: provider })).toContainText("未設定");
  }
  await expect(page.getByRole("alert")).toContainText("使える AI プロバイダがありません");
  await expect(page.getByRole("button", { name: "保存" })).toBeDisabled();
  await expect(page.locator("#selection")).toBeDisabled();
  for (const group of ["Anthropic Claude", "OpenAI", "Google Gemini"]) {
    await expect(page.locator(`optgroup[label^="${group}"]`)).toBeDisabled();
  }

  // ── 鍵が無いので生成の導線も出ない ──
  await page.goto(`${ADMIN}/issues`);
  await expect(page.getByRole("link", { name: "AI で作る" })).toHaveCount(0);
  await page.goto(`${ADMIN}/issues/generate`);
  await expect(page.getByRole("status")).toContainText("API キーの登録が必要");

  // ── OpenAI のキーを登録する（入力は伏字・値は返ってこない） ──
  await page.goto(`${ADMIN}/settings/ai`);
  const openAiField = keyPanel.locator(".field", { hasText: "OpenAI" });
  const input = openAiField.locator('input[name="apiKey"]');
  await expect(input).toHaveAttribute("type", "password");
  await input.fill(DUMMY_KEY);
  await openAiField.getByRole("button", { name: "登録" }).click();

  await expect(page.getByRole("status")).toContainText("API キーを登録しました");
  // 末尾 4 文字だけのマスク表示。平文はページに出ない。
  await expect(openAiField).toContainText("登録済み ····abcd");
  await expect(openAiField).toContainText("UTC");
  await expect(page.locator("body")).not.toContainText(DUMMY_KEY);
  await expect(openAiField.locator('input[name="apiKey"]')).toHaveValue("");

  // ── DB には平文ではなく封緘済み（v1.…）の値が入っている ──
  const conn = await connect();
  try {
    const [rows] = await conn.query<
      ({ provider: string; secret: string; hint: string } & mysql.RowDataPacket)[]
    >("SELECT provider, secret, hint FROM ai_credentials");
    expect(rows).toHaveLength(1);
    expect(rows[0].provider).toBe("OPENAI");
    expect(rows[0].hint).toBe("abcd");
    expect(rows[0].secret.startsWith("v1.")).toBe(true);
    expect(rows[0].secret).not.toContain(DUMMY_KEY);
  } finally {
    await conn.end();
  }

  // ── 登録した OpenAI だけが選べるようになる ──
  await expect(page.locator('optgroup[label^="OpenAI"]')).not.toBeDisabled();
  await expect(page.locator('optgroup[label^="Anthropic Claude"]')).toBeDisabled();
  await expect(page.locator("#selection")).toBeEnabled();
  await expect(page.getByRole("button", { name: "保存" })).toBeEnabled();

  // ── モデルを選んで保存すると、以降その設定が実効になる ──
  const openAiOption = page.locator('optgroup[label^="OpenAI"] option').first();
  const selected = (await openAiOption.getAttribute("value")) ?? "";
  await page.locator("#selection").selectOption(selected);
  await page.getByRole("button", { name: "保存" }).click();
  await expect(page.getByRole("status")).toContainText("保存しました");
  await expect(page.locator("#selection")).toHaveValue(selected);

  // ── 生成の導線が出る（生成そのものは外部 API なのでここでは叩かない） ──
  await page.goto(`${ADMIN}/issues`);
  await expect(page.getByRole("link", { name: "AI で作る" })).toBeVisible();
  await page.goto(`${ADMIN}/issues/generate`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("AI でイシューを作る");

  // ── 削除すると未設定に戻り、導線も消える ──
  await page.goto(`${ADMIN}/settings/ai`);
  await openAiField.getByRole("button", { name: "削除" }).click();
  await expect(page.getByRole("status")).toContainText("API キーを削除しました");
  await expect(openAiField).toContainText("未設定");
  await expect(page.locator("#selection")).toBeDisabled();

  await page.goto(`${ADMIN}/issues`);
  await expect(page.getByRole("link", { name: "AI で作る" })).toHaveCount(0);
});

test("PR #58: 短すぎるキーは保存せず、理由を返す", async ({ page }) => {
  await page.goto(`${ADMIN}/settings/ai`);
  const geminiField = page.locator(".panel", { hasText: "API キー" }).locator(".field", {
    hasText: "Google Gemini",
  });
  await geminiField.locator('input[name="apiKey"]').fill("sk-short");
  await geminiField.getByRole("button", { name: "登録" }).click();

  // 「使える AI プロバイダがありません」の alert も同時に出るので、理由の方を名指しで見る。
  await expect(page.getByRole("alert").filter({ hasText: "API キーが短すぎます" })).toBeVisible();
  await expect(page.locator(".panel", { hasText: "API キー" })).toContainText("未設定");

  const conn = await connect();
  try {
    const [rows] = await conn.query<mysql.RowDataPacket[]>("SELECT * FROM ai_credentials");
    expect(rows).toHaveLength(0);
  } finally {
    await conn.end();
  }
});
