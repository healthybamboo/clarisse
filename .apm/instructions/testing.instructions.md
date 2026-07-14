---
applyTo: "**/*.{test,spec}.{ts,tsx}"
description: "Testing pyramid — Vitest units, DB integration tests, Playwright e2e (per-target regression + disposable per-PR specs with video)"
---

## テスト戦略

3 層で担保する: **ユニット（Vitest）→ DB 結合（Vitest）→ E2E（Playwright）**。

### 1. ユニット（Vitest）
- モノレポ全体で **Vitest**。テストは**各ソースと同階層の `__tests__/` ディレクトリ**に置く
  （`foo/bar.ts` → `foo/__tests__/bar.test.ts`。相対 import は 1 階層ぶん深くなる）。
- 必ずカバー: ドメイン不変条件、i18n、[Mapper](./mappers.instructions.md)（往復）、SQL/クエリビルダ、
  ユースケース（ポートの in-memory fake を [DI](./dependency-injection.instructions.md) の子コンテナに登録）。
  - **Mapper は追加/変更のたびに同じ変更で純粋（DB 不要）テストを書く**（忘れやすい・後回し禁止）。
    Repository の DB 結合テスト経由での検証は Mapper 単体テストの代替にならない（[Mapper 規約](./mappers.instructions.md)）。
- 純粋・高速・独立。**テスト名（`it`/`test`）は日本語で挙動を述べ、必ず `正常系:` か `異常系:`
  の prefix を付ける**（期待通りに成功する系は `正常系:`、拒否・例外・エラーを検証する系は `異常系:`）。
  例: `it("正常系: i18n を {en,ja} の JSON に pack する")` / `it("異常系: 不正な locale を弾く")`。
  `describe` はテスト対象のシンボル名でよい（prefix は不要）。

### 2. DB 結合テスト（Vitest）
- Repository/アダプタを**実 DB**（ローカル MariaDB / ローカル D1）に対して検証する。
- `__tests__/*.db.test.ts` に分け、DB が無い環境ではスキップ可能に（env フラグ or Vitest の設定で分離）。
- CI では docker の MariaDB / `wrangler d1 --local` を立ててから実行。各テストは自分のデータを作って片付ける。

### 3. E2E（Playwright, リポジトリ直下 `e2e/`）
- Playwright 環境は **`apps/` の外側 `e2e/`** に置く。**Playwright projects で 3 つに分ける**（タグではなく
  ディレクトリで分離。`@pr` タグ運用は廃止）:
  - **永続化シナリオ / 本流**（`e2e/web/`・`e2e/admin/` の `*.spec.ts` → `web`/`admin` プロジェクト）:
    admin で作成 → publish → reader に反映、のように**データを永続化して**フローを通す回帰。リポジトリに残す。
    `pnpm --filter clarisse-e2e test`。
  - **使い捨て（per-PR）E2E**（`e2e/pr/` の `*.spec.ts` → `pr` プロジェクト、`test:pr`）:
    **その PR の変更に固有**の動作確認を置く**使い捨て**ファイル。汎用の PR smoke ではない。
    ブランチ分離で「その PR のブランチにはその PR の spec しか無い」ため per-PR に自然に閉じる。
    **video/trace/screenshot を常時記録**し、`e2e.yml`（`on: pull_request`）が録画をアーティファクト化する
    → レビュアーは手で動作確認せず**動画を見るだけ**で済む（これが主目的）。
    **マージ前に削除する**（`main` では `e2e/pr/` を空に保つ。`ci.yml` の `pr-e2e-clean` が残存を検知して落とす）。
    書き方テンプレは `e2e/pr/README.md`。ローカル確認は **`pnpm e2e:pr [PR番号]`** の 1 コマンド
    （DB 用意 → 録画つき実行 → 動画/HTML レポートのパス表示。番号省略時は `gh` で自動解決）。
- **バグ修正は回帰テストを先に書く**（失敗を再現してから直す）。回帰は本流（`web`/`admin`）へ、
  その PR 限定の動作確認は使い捨て（`pr/`）へ、と使い分ける。

### PR 動作確認フロー（使い捨て e2e。main 直コミット禁止）
1. 変更用ブランチを切る（`main` に直接コミットしない）。実装 → `pnpm check` 緑。
2. push して **PR を作成**（`gh pr create`）。ここで **PR 番号**が確定する。
3. その PR の変更に固有の動作確認を **`e2e/pr/<変更名>.spec.ts`** に書く（コメントに `PR #<番号>` を残す）。
   実 URL を操作して**ユーザー視点の挙動**を通す（動画に残る＝レビュー材料）。commit して PR を更新。
4. **CI（`e2e.yml`）が自動で録画**し `pr-e2e-recording` アーティファクトに上げる。ローカルなら
   **`pnpm e2e:pr [PR番号]`**（DB 用意 → 録画つき実行 → 動画/レポートのパス表示）。
5. レビュアーは**動画を見るだけ**で動作確認できる（手で再現しない）。
6. **マージ前に `e2e/pr/` の使い捨て spec を削除**する（`main` は空。`ci.yml` の `pr-e2e-clean` が担保）。
