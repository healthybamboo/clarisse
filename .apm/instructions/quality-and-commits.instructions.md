---
applyTo: "**"
description: "Quality gates and Conventional Commits for Clarisse"
---

## 品質ゲート & コミット

### ツール
- TypeScript `strict`（共有 base config を extend、コピペしない）。
- **Biome** で format + lint（設定はルート `biome.json`・recommended ルール）。ルートから一括:
  - `pnpm lint`（= `biome check`）／`pnpm lint:fix`（`--write`）／`pnpm format`。
  - tsyringe の**パラメータデコレータ**は `javascript.parser.unsafeParameterDecoratorsEnabled` で許可。
  - **`.astro` は Biome 対象外**（テンプレートを解析できず誤検知するため）。`.astro` の型は Astro の
    ツール（astro build / astro check）が担保する。
- 品質ゲート: **`pnpm check`（= lint → typecheck → test）**。CI は `.github/workflows/ci.yml`。
  赤ならマージ不可。

### コミット（Conventional Commits）
- 形式: `<type>(<scope>): <subject>`（type は feat/fix/docs/refactor/test/chore/ci/build/perf/style）。
- subject は小文字始まり・命令形・末尾ピリオドなし。scope 例: `web` `admin` `db` `domain` `infra`。
- **フッターに `Co-Authored-By` を入れない**。Issue 参照や `BREAKING CHANGE:` のみ。
- 1 コミット = 1 論理変更。

### PR チェックリスト
- [ ] 依存規則を尊重（domain は純粋）。
- [ ] 手書き SQL なし・スキーマ変更に migration あり。
- [ ] 公開シンボルに TSDoc ＋ テスト。
- [ ] **追加/変更した Mapper に純粋（DB 不要）ユニットテストがある**（DB 結合テストで代替しない）。
- [ ] `typecheck` + `test` + `biome check` 緑。
