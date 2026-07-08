# Clarisse

> Knowing the "behind" matters more than the news itself.

pnpm モノレポ。データの流れは **admin(編集元) → D1(配信) → reader** の二層。

```
apps/            デプロイ可能なサービス
  web/           reader — Astro SSR on Cloudflare Workers（D1 を読む）
  admin/         admin  — Hono on Node + MariaDB（編集して D1 へ publish）
packages/
  domain/        @clarisse/domain — 純粋なドメイン層（型 / VO / i18n、I/O なし）
  db/            @clarisse/db     — 永続化層（Drizzle スキーマ / migration / マッパ / reader read / publish 組立）
infra/           インフラ as code
  k3s/           admin を自宅 k3s に載せる manifests + Dockerfile
  ansible/       k3s 導入 & admin デプロイの playbook
docker-compose.yml  ローカル開発用 MariaDB（開発オーケストレーション）
design/          デザインモック（デプロイ対象外・参照用）

db:  D1 の DDL は packages/db（Drizzle スキーマ＋migration が唯一の定義） / MariaDB init は apps/admin/db
```

コード規約は `.claude/skills/clarisse-engineering`（DDD・純粋 domain・migration＋型付き SQL・TSDoc・Vitest）。

## 共有パッケージ（`@clarisse/domain` / `@clarisse/db`）
admin と web の接点は「D1 のスキーマ＝DBモデル」。HTTP 契約(OpenAPI)ではなく **DB 経由の依存**なので、
モデルとスキーマを共有パッケージに集約してドリフトを防ぐ。依存規則により役割を分離:
- **`@clarisse/domain`（純粋）**: ドメイン型（camelCase / i18n=`I18nText`）と i18n ヘルパのみ。DB/wrangler/fs を import しない。
- **`@clarisse/db`（永続化）**: Drizzle スキーマ（`src/schema/d1.ts` が D1 DDL の唯一の定義）→ `drizzle-kit generate` で migration。
  `row↔domain` マッパ、reader の型付き read（`createReaderDb`）、admin の publish 組立（Drizzle→`{sql,params}`）。手書き SQL は無し。

- **reader（apps/web）**: Astro `output: "server"` の SSR。全ページをサーバ描画するので検索インデックス可（SPA ではない）。`Astro.locals.runtime.env.DB` で D1 を読む。→ `clarisse.news`
- **admin（apps/admin）**: Hono on Node。MariaDB（編集元）で編集し、「publish」で D1 へ upsert。publish はローカルも本番も `wrangler d1 execute` に統一（local=`--local` / prod=`--remote`）。→ 自宅 k3s

## 必要なもの
- Node 22 / pnpm 9（`corepack` または `npm i -g pnpm`）
- Docker（ローカルの MariaDB 用）

## ローカル開発（まとめて起動）
```bash
pnpm install
pnpm dev
```
`pnpm dev` は 1) MariaDB を docker で起動・待機 → 2) ローカル D1 に migration 適用 → 3) reader(:4321) と admin(:8787) を並列起動する。

体験フロー:
1. admin <http://localhost:8787> でフォームから issue を保存（→ MariaDB）
2. 「D1 へ publish →」を押す（→ ローカル D1 に upsert）
3. reader <http://localhost:4321> を再読み込み → D1 の内容が SSR で出る

個別のコマンド:
```bash
pnpm db:up        # MariaDB のみ起動（--wait）
pnpm db:init      # ローカル D1 に migration 適用
pnpm db:reset     # MariaDB をボリュームごと作り直し
pnpm test         # 全パッケージの Vitest
pnpm typecheck    # 全パッケージの型チェック
pnpm --filter @clarisse/db db:generate   # スキーマ変更→ migration 生成
pnpm --filter clarisse-web dev      # reader だけ
pnpm --filter clarisse-admin dev    # admin だけ
```

## デプロイ（reader → Cloudflare）
GitHub Actions。詳細は `apps/web/wrangler.toml` の手順コメント参照。
- `vX.X.X` タグ → 本番（clarisse.news）
- `main` へ push（`apps/web/**`）→ ステージング（stg.clarisse.news）

事前に Cloudflare 側で D1 作成・`database_id` 差し替え・`CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` の登録が必要。

## admin のデプロイ（自宅 k3s）
admin は Cloudflare には載せず、自宅 k3s で運用（MariaDB も同じ namespace）。
- 手動: `infra/k3s/README.md`（イメージ build→import→`kubectl apply -k infra/k3s`）
- 自動: `infra/ansible/README.md`（`ansible-playbook site.yml` で k3s 導入＋デプロイ）

publish はローカルも本番も `wrangler d1 execute`。k3s の admin は `D1_TARGET=remote` で
本番 D1 へ書く（要 `apps/admin/wrangler.toml` の `database_id` と Cloudflare トークン）。
