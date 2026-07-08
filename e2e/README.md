# e2e — Playwright（対象別 + 使い捨て PR）

`apps/` の外側に置く E2E。3 プロジェクト:

- **永続化シナリオ / 本流**（`web/`・`admin/` の `*.spec.ts`）: admin 作成 → publish → reader 反映 のように
  **データを永続化**して回帰を担保する。リポジトリに残す。`pnpm --filter clarisse-e2e test`（`web`+`admin`）。
- **使い捨て PR e2e**（[`pr/`](./pr/README.md) の `*.spec.ts`）: **その PR の変更に固有**の動作確認。
  video/trace 常時記録。**マージ前に削除する使い捨て**（`main` では空 = `ci.yml` の `pr-e2e-clean` が担保）。
  ブランチ分離で per-PR に閉じる。`pnpm --filter clarisse-e2e test:pr`（`pr` プロジェクト）。
  狙い: PR を投げたら CI が動画付きで動作を示し、レビュアーは手で確認せず**動画を見るだけ**で済む。

## ローカル実行
```bash
pnpm install
pnpm --filter clarisse-e2e install:browsers   # 初回のみ（chromium）
pnpm db:up && pnpm db:init                     # MariaDB 起動 + ローカル D1 migration
pnpm --filter clarisse-e2e test                # 本流（永続化シナリオ）
pnpm --filter clarisse-e2e test:pr             # e2e/pr/ の使い捨てだけ（動画つき）
```
サーバ（web:4321 / admin:8787）は playwright.config の `webServer` が自動起動する（既存起動があれば再利用）。

CI（PR）は `.github/workflows/e2e.yml` が MariaDB + D1 を用意して `e2e/pr/` を実行し、録画を
`pr-e2e-recording` アーティファクトに上げる。使い捨て spec の書き方は [`pr/README.md`](./pr/README.md)。
