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

// admin は既定で Basic 認証が掛かる。E2E 専用の資格情報でサーバを起動し、ブラウザにも同じ値を渡す。
const ADMIN_ORIGIN = "http://localhost:8787";
const ADMIN_CREDENTIALS = { username: "e2e", password: "e2e-only" };

export default defineConfig({
  testDir: ".",
  fullyParallel: false,
  // 全 spec が同じ admin サーバと同じ編集元(MariaDB) を触るので、ファイル間も並列にしない
  // （並列だと片方の spec が入れた AI キーをもう片方が観測する等、順序依存で落ちる）。
  workers: 1,
  reporter: "list",
  // web プロジェクトの本流も admin を操作するので全体に効かせる（origin 指定で admin 以外へは送らない）。
  use: { httpCredentials: { ...ADMIN_CREDENTIALS, origin: ADMIN_ORIGIN } },
  projects: [
    { name: "web", testDir: "./web", use: { baseURL: "http://localhost:4321" } },
    { name: "admin", testDir: "./admin", use: { baseURL: ADMIN_ORIGIN } },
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
      url: `${ADMIN_ORIGIN}/health`,
      reuseExistingServer: true,
      timeout: 120_000,
      // admin の publish がローカル D1（web の .wrangler/state）へ届くよう wrangler の実行 cwd を渡す。
      // CLARISSE_SECRET_KEY は「API キーを暗号化して DB に保存する」経路を通すためのテスト用マスタ鍵
      // （使い捨て・本番の鍵ではない）。これが無いと設定画面はキー登録を拒否する。
      env: {
        BASIC_AUTH: `${ADMIN_CREDENTIALS.username}:${ADMIN_CREDENTIALS.password}`,
        CLARISSE_WRANGLER_CWD: webCwd,
        CLARISSE_D1_DATABASE: "clarisse",
        CLARISSE_SECRET_KEY: "Y2xhcmlzc2UtZTJlLXRlc3QtbWFzdGVyLWtleS0zMmI=",
      },
    },
  ],
});
