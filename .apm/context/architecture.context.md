# Clarisse — project context

因果マップ × ニュースのプロダクト。出来事の「裏側」（原因→注目→帰結）を可視化する。
一次ターゲットは国際／英語圏。

## データフロー（二層）
`admin(編集元: MariaDB) → publish → D1(配信, Cloudflare) → reader`
- **reader** = `apps/web` — Astro SSR on Cloudflare Workers。D1 を読むだけ。SEO のため **SSR 必須・SPA 禁止**。→ clarisse.news
- **admin** = `apps/admin` — Hono on Node + MariaDB。編集して D1 へ publish。→ 自宅 k3s（Cloudflare には載せない）
- D1 は「再生成可能なキャッシュ」。編集元は MariaDB。

## モノレポ構成（pnpm）
```
apps/web         reader (Astro SSR / Cloudflare)
apps/admin       admin  (Hono Node + MariaDB)
packages/domain  @clarisse/domain — 純粋なドメイン層（I/O なし）
packages/db      @clarisse/db     — 永続化（Drizzle スキーマ/migration/マッパ/reader read/publish 組立）
infra/k3s        admin の k3s manifests + Dockerfile
infra/ansible    k3s 導入 & デプロイ playbook
```

## 技術スタックの制約（ユーザー確定事項）
- Node.js / TypeScript に統一（admin もあえて Node）。
- できるだけ軽量。Cloudflare Workers で確実に動くこと。
- 依存は **pnpm** で一元管理。ローカルは `pnpm dev` で MariaDB(docker)＋reader＋admin をまとめて起動。
- 永続化は **Drizzle**：スキーマを 1 回定義→型を派生、DDL は migration が正。手書き SQL 文字列は使わない。

## デプロイ
- reader: GitHub Actions。`vX.X.X` タグ→本番 clarisse.news／`main` push(`apps/web/**`)→stg.clarisse.news。
- admin: イメージを **GHCR（ghcr.io）へ push**（**arm64 必須** — ラズパイ向け）。自宅 k3s の
  **self-hosted runner** がそのイメージを pull してデプロイする（`infra/k3s` / `infra/ansible`）。
  admin は `D1_TARGET=remote` で本番 D1 へ publish。
- GitHub Pages: `design/` のデザインモックのみ（参照用・非アプリ）。
