---
applyTo: "apps/admin/src/interface/**"
description: "Admin interface layer — React (.tsx) views SSR'd via renderToStaticMarkup, CSS Modules, esbuild bundle"
---

## admin の interface 層（React ビュー + CSS Modules）

admin の画面は **React コンポーネント（`.tsx`）で書く**。HTML 文字列テンプレートを手書きしない
（テンプレートリテラルで DOM を組み立てない）。ルートは薄いまま（[architecture](./architecture.instructions.md)）:
入力を parse → ユースケースを 1 つ呼ぶ → **React 要素を SSR して文字列で返す**。

### ビュー = React コンポーネント
- ページ/レイアウトは `interface/http/views/*.tsx` に React 関数コンポーネントで置く（`Shell`・
  `IssuesListPage` 等）。**PascalCase** の名前と `.tsx` ファイル。props は `interface` 型で受ける。
- サーバは SSR して文字列を返す: `renderPage(title, <Page … />)` が
  `"<!doctype html>\n" + renderToStaticMarkup(<Shell title=…>…</Shell>)` を返す。クライアント JS は
  出さない（**admin は静的 SSR。ハイドレーションしない**）。イベントハンドラを props に渡さない。
- ルート（`routes/*.tsx`）は JSX を返すだけ。SQL・業務ルールを書かない。必要な React ライブラリは
  足してよい（`react` / `react-dom` は external にしてバンドルから除外＝実行時に解決）。

### スタイル = CSS Modules
- ページ固有のスタイルは同階層の **`*.module.css`**（`ui.module.css` 等）。`import styles from
  "./ui.module.css"` し `className={styles.wrap}` で当てる。esbuild がクラス名をスコープする
  （`.ui_wrap` のようにハッシュ化）。
- **共通コンポーネント（`.btn` / `.chip` / `.card` / `.status`）は `@clarisse/ui` のグローバル CSS**
  を使う（`className="btn btn--ember"`）。CSS Modules と混在してよい: レイアウトは module、
  再利用パーツはグローバルクラス。
- 色・間隔などのトークンは `@clarisse/ui` の `theme.css`（唯一の真実 = `design/theme.css` の移植）。
  module 内では `var(--ember)` 等で参照する。**module 内に素のタグセレクタを書かない**
  （クラスしかスコープされない。子孫の生要素は `.parent :global(td)` で当てる）。
- **module のクラス名はビルド時にハッシュ化される**（`.error` → `.ui_error`）。よって
  **e2e/外部が固定クラス名で掴む要素を module に置かない**。操作結果メッセージ（`.flash`/`.error`）の
  ように「全画面で再利用 ＆ テストが掴む」要素は `@clarisse/ui` のグローバルクラスにし、
  併せて `role`（`status`/`alert`）を付けて安定・意味づけする。

### バンドル（esbuild）
- admin は **esbuild でバンドルして起動**する（`build.mjs`）。`tsx` 直実行ではない。
  - `@clarisse/*` はバンドルに取り込む。third-party（`react`/`hono`/`mysql2`/`drizzle-orm`/
    `tsyringe`/`wrangler` 等）は **external**（実行時 `node_modules` から解決）。
  - `*.module.css` は esbuild が集約して `dist/main.css` に出力し、クラス名をスコープする。
    サーバはその CSS を読んで `<style>` にインラインする（`render.tsx` が `dist/main.css` を読む。
    テスト時など無い場合は空文字にフォールバック）。
  - JSX は自動ランタイム（`jsxImportSource: "react"`）。デコレータは `experimentalDecorators`。
  - **バンドル後はファイルパスを `import.meta.url` 基準にしない**（`dist/` に移るため壊れる）。
    実行ディレクトリ基準 `resolve(process.cwd(), …)` で解決する（pnpm は cwd=apps/admin で実行）。
    例: migration フォルダ。
- スクリプト: `build`（`node build.mjs`）／`dev`（`--watch`）／`start`（build → 起動）。

### テスト
- ビューは **`renderToStaticMarkup` で文字列化して検証**する（`views/__tests__/*.test.tsx`）。
  DOM ライブラリは要らない（`environment: "node"`）。出力に必要な文言・クラスが含まれるか等を assert。
- vitest は JSX を自動ランタイムで transform し（`esbuild: { jsx: "automatic", jsxImportSource:
  "react" }`）、tsyringe 用に `setupFiles: ["reflect-metadata"]` を読む（`vitest.config.ts`）。
