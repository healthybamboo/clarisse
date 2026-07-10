# e2e — Playwright（対象別 + 使い捨て PR）

`apps/` の外側に置く E2E。3 プロジェクト:

- **本流（回帰）**（`web/`・`admin/` の `*.spec.ts`）: reader の SSR / D1 疎通、admin の MariaDB 疎通など、
  環境を担保する回帰。リポジトリに残す。`pnpm --filter clarisse-e2e test`（`web`+`admin`）。
  CI は `main` へのマージ時に 1 回だけ回す（`.github/workflows/e2e.yml`）。
- **使い捨て PR e2e**（[`pr/`](./pr/README.md) の `pr-<PR番号>.spec.ts`）: **その PR の変更に固有**の動作確認。
  video/trace 常時記録。証票として残してよい（削除不要）。CI はこの PR の spec があれば実行、無ければスキップ
  （`.github/workflows/e2e-pr.yml`）。`pnpm --filter clarisse-e2e test:pr`（`pr` プロジェクト）。
  狙い: PR を投げたら CI が動画付きで動作を示し、レビュアーは手で確認せず**動画を見るだけ**で済む。

## ローカル実行
```bash
pnpm install
pnpm --filter clarisse-e2e install:browsers   # 初回のみ（chromium）
pnpm db:up && pnpm db:init                     # MariaDB 起動 + ローカル D1 migration
pnpm --filter clarisse-e2e test                # 本流（回帰）
pnpm e2e:pr 42                                 # e2e/pr/pr-42.spec.ts の使い捨てだけ（動画つき）
```
サーバ（web:4321 / admin:8787）は playwright.config の `webServer` が自動起動する（既存起動があれば再利用）。

CI（PR）は `.github/workflows/e2e-pr.yml` が MariaDB + D1 を用意して `e2e/pr/pr-<PR番号>.spec.ts` を実行し、
録画を `pr-e2e-recording` アーティファクトに上げる。使い捨て spec の書き方は [`pr/README.md`](./pr/README.md)。
