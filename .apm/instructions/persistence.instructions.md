---
applyTo: "packages/db/**,apps/web/**,apps/admin/**"
description: "Persistence & SQL — Drizzle schema as the single definition, migrations, no hand-built SQL"
---

## 永続化 & SQL（Drizzle に統一）

「大量の手書き SQL 文字列＋手書き型の二重管理」は撤廃対象。**DB は全部 Drizzle**（Prisma は使わない・
admin/web でツールをズラさない）。以下を守る。

- **スキーマは Drizzle で 1 回だけ定義**し、型は `InferSelectModel`/`InferInsertModel` で**派生**する（手書き型禁止）:
  - **D1（配信・Workers）**: `drizzle-orm/d1`。`packages/db/src/schema/d1.ts`。migration は
    `pnpm --filter @clarisse/db db:generate` → `packages/db/migrations/d1/`、適用は `wrangler d1 migrations apply`。
  - **MariaDB（admin の編集元・Node）**: `drizzle-orm/mysql2`。
    `apps/admin/src/infrastructure/mariadb/schema.ts`。migration は `pnpm --filter clarisse-admin db:generate`
    → `apps/admin/migrations/mariadb/`、**アプリ起動時に自動適用**（`db.ts` の `migrateMariaDb`。init.sql は廃止）。
  - **出荷済み migration は編集しない。必ず新規追加。**
- **D1（SQLite）アクセスは `@clarisse/db` に集約＆抽象化する**（admin=書き込み・web=読み取り、両方が使う）:
  - **メインエントリ（`@clarisse/db`）は Workers 安全**。`node:*` を持ち込まない（web が import するため）。
    schema・mapper・reader（`createReaderDb`）を提供。
  - **書き込み（wrangler 実行）は Node 専用サブパス `@clarisse/db/node`** に置く（`WranglerD1Publisher`）。
    web はここを import しない。admin のポート実装は薄く委譲するだけ。
- **読み書きは Drizzle 経由**。文字列連結・手書きエスケープ禁止・常にパラメータ化。
  - reader（Workers）: `@clarisse/db` の `createReaderDb(env.DB)` の型付き read。
  - admin（Node）: MariaDB は Drizzle 型付きクエリ。D1 publish は `@clarisse/db/node` の `WranglerD1Publisher`
    （payload 写像→`{sql,params}`→`renderInlineScript`→wrangler 実行）に委譲。
- **行↔ドメインの変換は全て [Mapper](./mappers.instructions.md) クラス**（`toXxx` の自由関数を作らない）。`mapper/` に置き、テスト必須。
- **publish はリポジトリ／ユースケース**であって SQL 文字列関数ではない。local/remote はアダプタの設定差分。

> 理由: スキーマ定義を1つにすれば「型・migration・クエリ」が同期し、AI が人手の再導出なしにテーブルを増やせる。

### Repository（DDD）
- 集約ごとに **Repository ポートを消費側アプリの application 層**に置く（domain には置かない＝
  admin-only。[architecture](./architecture.instructions.md) / [domain-modeling](./domain-modeling.instructions.md)）。
  infrastructure が実装する。永続化の詳細（SQL/ドライバ）は実装に閉じ、ドメイン型でやり取りする。
- **単一消費者なら 1 つの `<集約>Repository`**（`findAll`/`findById`/`save`/必要に応じ `delete`）にまとめる。
  **Find/Mutate 分割（ISP）は、ポートを共有し read-only の消費者がいる場合のみ**検討する。
- 行↔ドメインの変換は [Mapper](./mappers.instructions.md) クラス（`EntityMapper`）で行う。
- ポートは [DI](./dependency-injection.instructions.md) でユースケースに注入する。
