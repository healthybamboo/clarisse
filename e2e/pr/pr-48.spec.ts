import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// PR #48: ローカル/E2E 用シードの使い捨て e2e。seed を 2 回実行（冪等）→ reader のトップ＋
// 因果マップにサンプルが出ることを確認する。レビュアーは録画で #25 の成果を確認できる。

const READER = "http://localhost:4321";
const SLUG = "yen-160";
const TITLE = "Yen breaks 160 against the dollar";

function runSeed(): void {
  // 編集元 → publish → ローカル web の D1 まで流す。env は seed 側の既定（MariaDB 127.0.0.1:3307 /
  // CLARISSE_WRANGLER_CWD=../web）に委ねる。CI/ローカルとも一致。
  execSync("pnpm --filter clarisse-admin seed", { stdio: "inherit", env: process.env });
}

test.beforeAll(() => {
  // 2 回実行して冪等（重複や FK エラーで落ちないこと）を担保する。
  runSeed();
  runSeed();
});

test("PR #48: seed で reader のトップ＋因果マップにサンプルが表示される（冪等）", async ({
  page,
}) => {
  // トップ: サンプル記事カードが出る
  await page.goto(`${READER}/`);
  await expect(page.getByText(TITLE).first()).toBeVisible();
  await expect(page.getByText("D1 error")).toHaveCount(0);

  // 因果マップ: 入れ子の原因ツリー・諸説あり・未来ツリーが描画される
  // （lead 文と重複しない、ノード固有の見出しで検証する）
  await page.goto(`${READER}/issues/${SLUG}`);
  await expect(page.getByText("US rates stay high")).toBeVisible(); // 入れ子の子ノード（原因）
  await expect(page.getByText("BOJ cautious on hikes")).toBeVisible(); // 入れ子の子ノード（原因）
  await expect(page.getByText("Speculative yen selling")).toBeVisible(); // 諸説あり
  await expect(page.getByText("Import prices squeeze households")).toBeVisible(); // 未来
});
