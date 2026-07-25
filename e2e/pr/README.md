# e2e/pr — 使い捨て（per-PR）E2E

**その PR の変更に固有**の動作確認をここに置く。狙いは「PR を投げたら、その変更が実際に動くかを
CI が動画付きで示し、レビュアーは手で動作確認せず動画を見るだけで済む」こと。
**マージ前に削除する**——`main` では `e2e/pr/` を空に保つ運用（`ci.yml` の `pr-e2e-clean` が残存を
検知して落とす）。動作確認の証票は CI が上げる録画アーティファクトが担い、spec 自体は残さない。

## ルール
- **1 PR = `pr-<PR番号>.spec.ts` を 1 つ**（例: PR #42 なら `pr-42.spec.ts`）。
  前提として PR 番号が発行されて初めてこのファイルを作れる。CI はこのファイル名で「その PR の e2e が
  あるか」を判定し、あれば実行・なければスキップする（`e2e-pr.yml` の `detect` ジョブ）。
- CI は**この PR の spec だけ**を回す（過去 PR の使い捨て spec が残っていても対象にしない）。
- **video/trace/screenshot は常時記録**（`playwright.config.ts` の `pr` プロジェクト）。CI がアーティファクトに上げる。
- 実 URL を直接叩く（`http://localhost:8787` = admin / `http://localhost:4321` = web）。`webServer` が自動起動。

## 実行
```bash
pnpm e2e:pr            # 現在ブランチの PR 番号を gh で自動解決 → DB 用意 → 録画つき実行 → 動画/レポートの場所を表示
pnpm e2e:pr 42         # PR 番号を明示（e2e/pr/pr-42.spec.ts を実行）
```
`pnpm e2e:pr` は `e2e/scripts/prVerify.sh`（`pnpm db:up && db:init` → その PR の spec を実行 →
録画/HTML レポートのパス表示）をまとめたワンコマンド。

CI: PR で `.github/workflows/e2e-pr.yml` が自動実行し、録画を `pr-e2e-recording` アーティファクトに上げる。

## テンプレート
```ts
import { expect, test } from "@playwright/test";

// PR #<番号>: <この変更が何を保証するか 1 行>。証票として残す使い捨て e2e。
test("<変更の期待挙動を述べる>", async ({ page }) => {
  await page.goto("http://localhost:4321/");
  // …その PR で追加/変更した挙動を実際に操作して検証する（動画に残る）…
  await expect(page.getByRole("heading")).toBeVisible();
});
```
