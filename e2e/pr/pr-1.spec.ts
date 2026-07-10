import { expect, test } from "@playwright/test";

// PR #1: Clarisse モノレポ「環境セットアップ」の動作確認（使い捨て・証票として残す）。
// reader(Astro SSR / Cloudflare Workers) と admin(Hono) が起動し、D1 / MariaDB への疎通が
// 取れることを、実際の画面操作と HTTP で示す（録画に残る）。ファイル名は PR 番号で閉じる。
test("monorepo environment boots: reader SSR + D1 and admin health are green", async ({
  page,
  request,
}) => {
  // reader: SSR で D1 疎通ステータスが出る（client JS なし）。
  await page.goto("http://localhost:4321/");
  await expect(page.getByRole("heading", { name: "D1 connectivity check" })).toBeVisible();
  const badge = page.getByText("D1 · connected");
  await expect(badge).toBeVisible();

  // CSS Modules 化の確認: バッジがハッシュ化クラスを持ち、ピル型（border-radius 999px）で描画される。
  await expect(badge).toHaveClass(/status/);
  const radius = await badge.evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  expect(radius).toBe("999px");

  // reader /api/health と admin /health が疎通を返す。
  const web = await request.get("http://localhost:4321/api/health");
  expect((await web.json()).d1).toBe("ok");
  const admin = await request.get("http://localhost:8787/health");
  expect((await admin.json()).mariadb).toBe("ok");
});
