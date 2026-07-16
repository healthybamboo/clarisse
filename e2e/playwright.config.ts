import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

// 3 プロジェクト:
// - web / admin（`pnpm test`）: 永続化シナリオ等の“本流”（回帰）。リポジトリに残す。
// - pr（`pnpm test:pr`）: `e2e/pr/` の**使い捨て**スペック = その PR の変更に固有の動作確認。
//   ブランチ分離により「その PR のブランチにはその PR のファイルしか無い」ので per-PR に閉じる。
//   video/trace/screenshot を常時記録し、CI がアーティファクト化 → レビュアーは動画を見るだけ。
// 前提: MariaDB 起動＆ローカル D1 migration 済み（ルートの `pnpm db:up && pnpm db:init`）。
const here = dirname(fileURLToPath(import.meta.url));
// admin の publish（wrangler d1 execute）はローカルでは web の wrangler.toml/.wrangler/state を使う。
const webCwd = resolve(here, "../apps/web");

export default defineConfig({
  testDir: ".",
  fullyParallel: false,
  reporter: "list",
  projects: [
    { name: "web", testDir: "./web", use: { baseURL: "http://localhost:4321" } },
    { name: "admin", testDir: "./admin", use: { baseURL: "http://localhost:8787" } },
    {
      name: "pr",
      testDir: "./pr",
      use: { video: "on", trace: "on", screenshot: "on" },
    },
  ],
  webServer: [
    {
      command: "pnpm --filter clarisse-web dev",
      url: "http://localhost:4321",
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: "pnpm --filter clarisse-admin start",
      url: "http://localhost:8787/health",
      reuseExistingServer: true,
      timeout: 120_000,
      // admin の publish がローカル D1（web の .wrangler/state）へ届くよう wrangler の実行 cwd を渡す。
      env: { CLARISSE_WRANGLER_CWD: webCwd, CLARISSE_D1_DATABASE: "clarisse" },
    },
  ],
});
