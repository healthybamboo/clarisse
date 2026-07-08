# e2e/pr — 使い捨て（per-PR）E2E

**その PR の変更に固有**の動作確認をここに置く。永続化シナリオ（`e2e/{web,admin}/*.spec.ts`）と違い、
**リポジトリに残さない使い捨て**。狙いは「PR を投げたら、その変更が実際に動くかを CI が動画付きで示し、
レビュアーは手で動作確認せず動画を見るだけで済む」こと。

## ルール
- **1 PR = このディレクトリに 1〜数個の `*.spec.ts`**。ファイル名はその変更を表す（例: `publishRetry.spec.ts`）。
- ブランチ分離で per-PR に閉じる: その PR のブランチにはその PR の spec しか無い ⇒ 他 PR とは干渉しない。
- **video/trace/screenshot は常時記録**（`playwright.config.ts` の `pr` プロジェクト）。CI がアーティファクトに上げる。
- **マージ前に削除する**（使い捨て）。`main` では空であること（`ci.yml` の `pr-e2e-clean` が残存を検知して落とす）。
- 実 URL を直接叩く（`http://localhost:8787` = admin / `http://localhost:4321` = web）。`webServer` が自動起動。

## 実行
```bash
pnpm e2e:pr            # 現在ブランチの PR 番号を gh で自動解決 → DB 用意 → 録画つき実行 → 動画/レポートの場所を表示
pnpm e2e:pr 42         # PR 番号を明示（出力を test-results/pr-42 でラベル）
```
`pnpm e2e:pr` は `e2e/scripts/prVerify.sh`（`pnpm db:up && db:init` → `pr` プロジェクト実行 →
録画/HTML レポートのパス表示）をまとめたワンコマンド。低レベルに回すだけなら
`pnpm --filter clarisse-e2e test:pr`。

CI: PR で `.github/workflows/e2e.yml` が自動実行し、録画を `pr-e2e-recording` アーティファクトに上げる。

## テンプレート
```ts
import { expect, test } from "@playwright/test";

// PR #<番号>: <この変更が何を保証するか 1 行>。マージ前に削除する使い捨て。
test("<変更の期待挙動を述べる>", async ({ page }) => {
  await page.goto("http://localhost:8787/");
  // …その PR で追加/変更した挙動を実際に操作して検証する（動画に残る）…
  await expect(page.locator(".flash.ok")).toBeVisible();
});
```
