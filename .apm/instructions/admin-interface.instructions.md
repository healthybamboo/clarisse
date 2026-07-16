---
applyTo: "apps/admin/src/interface/**"
description: "Admin interface layer — React (.tsx) views SSR'd via renderToStaticMarkup, CSS Modules, Vite dev-server/build"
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
  足してよい（`react` / `react-dom` は external にして prod バンドルから除外＝実行時に解決）。

### ルーティング = サブルーターを 1 つの app にマウント（app 初期化は 1 箇所）
Hono は Express の `express.Router()` と同じく「サブルーター（mini-app）を親にマウントする」モジュラー構成。
**`routes/*.tsx` の `new Hono()` はサブルーターであって、ルートごとにアプリ/サーバを初期化しているのではない**。
- **root の app（Hono）は composition root で 1 つだけ生成する**。`server.ts` の `createServer(deps)` が
  `const app = new Hono()` を作り、`app.route("/", xxxRoutes(deps))` で各ルート群をマウントして返す。
  `app.ts` がそれを default export し、dev は `@hono/vite-dev-server`、prod は `main.ts` の `serve()` が配信する。
  **`serve()` は 1 箇所（`main.ts`）だけ**。ルート app も 1 つ（server.ts）だけ。
- **`routes/*.tsx` は「サブルーターを返す関数」**にする。中で `const router = new Hono()` を作り、
  ハンドラを付けて `return router`。**変数名は必ず `router`**（サブルーターを `app` と名付けない）。
  `app` は root（server.ts の 1 個）専用の名前にして、両者を一目で区別する
  （`const app = new Hono()` をルートファイルに書くと「ルートごとに app を初期化している」と誤読される）。
- ルート関数は**依存（ユースケース束）を引数で受け取り**、内部で container を触らない・`new` しない
  （[dependency-injection](./dependency-injection.instructions.md)）。具象の配線は composition root だけが行う。
- 新しいルート群を足すときは `xxxRoutes(deps): Hono` を作り、`server.ts` の `ServerDeps` に依存を追加して
  `createServer` で `app.route("/", xxxRoutes(deps.xxx))` を 1 行足す（= 中央集約に 1 箇所だけ紐付ける）。

### スタイル = CSS Modules
- ページ固有のスタイルは同階層の **`*.module.css`**（`ui.module.css` 等）。`import styles from
  "./ui.module.css"` し `className={styles.wrap}` で当てる。Vite がクラス名をスコープする
  （`_wrap_<hash>` のようにハッシュ化）。
- **`<style>` へ inline する CSS 文字列は `import css from "./x.module.css?inline"` で得る**
  （Vite の `?inline` はスコープ済み CSS 文字列を返し、上の class map とクラス名が一致する）。
  dev は都度変換、prod（`vite build`）はバンドルへ埋め込む。生ファイルを読む fs ハックは使わない。
- **共通コンポーネント（`.btn` / `.chip` / `.card` / `.status`）は `@clarisse/ui` のグローバル CSS**
  を使う（`className="btn btn--ember"`）。CSS Modules と混在してよい: レイアウトは module、
  再利用パーツはグローバルクラス。
- 色・間隔などのトークンは `@clarisse/ui` の `theme.css`（唯一の真実 = `design/theme.css` の移植）。
  module 内では `var(--ember)` 等で参照する。**module 内に素のタグセレクタを書かない**
  （クラスしかスコープされない。子孫の生要素は `.parent :global(td)` で当てる）。
- **module のクラス名はビルド時にハッシュ化される**（`.error` → `_error_<hash>`）。よって
  **e2e/外部が固定クラス名で掴む要素を module に置かない**。操作結果メッセージ（`.flash`/`.error`）の
  ように「全画面で再利用 ＆ テストが掴む」要素は `@clarisse/ui` のグローバルクラスにし、
  併せて `role`（`status`/`alert`）を付けて安定・意味づけする。

### ビルド / 起動（Vite）
- admin は **Vite** で回す（`vite.config.ts`）。`tsx` 直実行や手書き esbuild スクリプトは使わない。
  - **dev = `@hono/vite-dev-server`**（`vite`）: 合成モジュール `src/app.ts`（`export default app`）を
    Vite 上で走らせ、TS/JSX/CSS Modules を都度変換。保存で SSR フルリロード（ブラウザ自動再読込）。
    **`handleHotUpdate` を自前で上書きしない**（既定が SSR リロードを正しく行う。`[]` を返すと
    Vite の伝播を止めてビュー変更が反映されなくなる）。
  - **prod = `vite build`**（`build.ssr = "src/main.ts"`）→ `node dist/main.js`。`serve()` は
    composition（main.ts）が持つ。`@hono/vite-build` の node アダプタは port をリテラル埋め込みし
    自前 serve を注入するので使わない（env 由来 port と競合）。
  - **合成は `src/app.ts`**（container 構築 → migration → `createServer` → `export default app`）、
    **Node 配信は `src/main.ts`**（`@hono/node-server` で listen するだけ）に分ける。dev は前者を、
    prod は後者を入口にする。dev は保存ごとに app.ts を再評価するので、**container(＝DB pool)と
    migration は `globalThis` に一度だけ載せて再利用**する（pool 増殖を防ぐ）。
  - `@clarisse/*` は TS ソースなので `ssr.noExternal` でバンドルに取り込む。third-party
    （`react`/`hono`/`mysql2`/`drizzle-orm`/`tsyringe`/`wrangler` 等）は external。
  - **`dist/` 実行時のファイルパスは `import.meta.url` 基準にしない**（`dist/` に移るため壊れる）。
    実行ディレクトリ基準 `resolve(process.cwd(), …)`（pnpm は cwd=apps/admin で実行）。例: migration。
- スクリプト: `dev`（`vite`）／`build`（`vite build`）／`start`（`vite build && node dist/main.js`）。
  - **デプロイ用イメージ（`infra/k3s/Dockerfile.admin`）も同じ**: build ステージで dev 依存込みで
    `vite build` し、runtime は prod 依存＋`dist/main.js` を `node dist/main.js` で起動する。
    **`tsx` 直実行にしない**（`.module.css` / `?inline` を処理できず起動時にクラッシュ→ readiness
    が通らず rollout がタイムアウトする）。`dist/` は `.gitignore` 対象で `pnpm deploy` に含まれない
    ため runtime ステージへ明示コピー、`migrations/` は `process.cwd()`（=WORKDIR）基準で解決する。
    **admin のビルド/起動方式を変えたら Dockerfile も必ず追従させる**（dev/prod/CI/デプロイで一致）。

### テスト
- ビューは **`renderToStaticMarkup` で文字列化して検証**する（`views/__tests__/*.test.tsx`）。
  DOM ライブラリは要らない（`environment: "node"`）。出力に必要な文言・クラスが含まれるか等を assert。
- vitest は Vite ベースなので `.module.css` / `?inline` をそのまま解決する。JSX は自動ランタイム
  （`esbuild: { jsx: "automatic", jsxImportSource: "react" }`）、tsyringe 用に
  `setupFiles: ["reflect-metadata"]` を読む（`vitest.config.ts`）。
