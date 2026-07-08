import { expect, test } from "@playwright/test";

// PR #1: Clarisse モノレポ初回導入の動作確認（使い捨て。マージ前に削除する）。
// reader が SSR で立ち上がり、D1 に接続し、ドメイン分割 / i18n 分離 / CSS Modules 化の後も
// 従来どおり描画されることを、実際の画面操作として録画で示す。
test("reader home renders (SSR + D1 + CSS Modules) after the monorepo refactor", async ({
  page,
}) => {
  await page.goto("http://localhost:4321/");

  // SSR: 見出しと D1 接続ステータスがサーバ描画で出る（client JS なし）。
  await expect(page.getByRole("heading", { name: "D1 connectivity check" })).toBeVisible();
  const badge = page.getByText("D1 · connected");
  await expect(badge).toBeVisible();

  // CSS Modules 化の確認: バッジがハッシュ化クラスを持ち、ピル型（border-radius 999px）で描画される。
  await expect(badge).toHaveClass(/status/);
  const radius = await badge.evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  expect(radius).toBe("999px");
});
