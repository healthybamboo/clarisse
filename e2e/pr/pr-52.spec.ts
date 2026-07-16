import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// PR #52: 意見マップパネルの使い捨て e2e。seed で意見マップを D1 へ投影 → 因果マップページ下部に
// 意見スペクトラム（各媒体の立場）が実データで出ることを確認する。

const READER = "http://localhost:4321";

test.beforeAll(() => {
  // 編集元 → publish → ローカル web の D1（意見マップ含む）。env は seed 既定に委ねる。
  execSync("pnpm --filter clarisse-admin seed", { stdio: "inherit", env: process.env });
});

test("PR #52: 因果マップページに意見スペクトラムが実データで反映される", async ({ page }) => {
  await page.goto(`${READER}/issues/yen-160`);

  // 意見セクション（論点・軸・各媒体の立場）が出る
  await expect(page.getByRole("heading", { name: "Where the outlets stand" })).toBeVisible();
  await expect(page.getByText("How should we view the weak yen?")).toBeVisible();
  // 軸の両極
  await expect(page.getByText("Correct it")).toBeVisible();
  await expect(page.getByText("Accept it")).toBeVisible();
  // 各媒体の立場（スペクトラム＋リスト）
  await expect(page.getByText("Wire News").first()).toBeVisible();
  await expect(page.getByText("Business Daily").first()).toBeVisible();
  await expect(page.getByText("Intervene to defend the yen.")).toBeVisible();
});
