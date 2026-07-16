---
applyTo: "apps/web/**"
description: "Reader frontend — CSS Modules, a server data-access (gateway) layer, no DB access in UI"
---

## フロントエンド（reader = apps/web）

reader は「軽量 FE ＋ サーバ側データアクセス層」。過度な BFF は作らない（実態と合わないので
BFF とは呼ばない）。データ取得は必ず層を噛ませ、**UI から DB / `@clarisse/db` を直接触らない**。

### データアクセス層（gateway）
- `apps/web/src/server/`（サーバ専用）に **gateway** を置く。gateway だけが `@clarisse/db` を import し、
  ドメイン型を返す。例: `server/gateways/issue.gateway.ts`、ページ用に束ねる `server/loaders/*.loader.ts`。
- ページ（`pages/*.astro`）は loader/gateway を呼ぶだけ。コンポーネントは受け取った props を描画するだけ。
- 命名は「gateway（永続化への入口）」「loader（ページ用にデータを束ねる）」。**"bff" は使わない。**

### ビューモデル（型定義とロジックを分ける）
- loader が返す**ビューモデル（表示用に解決済みの型・presentation DTO）は、ロジックと同じファイルに
  書かず別ファイルに分離**する。命名は `<name>.viewModel.ts`（例: `server/loaders/home.viewModel.ts`
  に `HomeData` / `TopicCardView`）。loader/gateway 側はそれを `import type` して使う。
- ビューモデルは presentation の契約（page が受け取って描画するだけ）。**I/O も業務ルールも持たない**
  純粋な型。解決（i18n の `t()`・`0|1`→bool 等）は loader のロジックが行い、型は viewModel に置く。

### ディレクトリ
```
layouts/     BaseLayout 等
components/   汎用 UI（フィーチャに依らない）
features/     issues / causal-map / opinion-map … フィーチャ単位に UI を閉じる
server/       gateway / loader（サーバ専用データアクセス。UI から DB を触らせない）
lib/          純粋なクライアント/共有ユーティリティ（I/O を持たない）
pages/        ルート（薄く: loader で取得 → features/components で描画）
```

### スタイル
- **CSS Modules** を使う（コンポーネントと同階層の `*.module.css`）。`.astro` から
  `import styles from "./Foo.module.css"` し、`class={styles.foo}` で当てる。命名衝突を避ける。
- **module 内は素のタグセレクタ（`h1`/`li`/`p` など）を書かない**。module はクラス（と id）しか
  スコープしないので、タグセレクタはグローバルに漏れる。要素にはクラスを付け、クラスで書く。
  例外的に子孫の生要素へ当てたい時だけ `.parent :global(code)` を使う。
- 色・間隔などのトークンは `:root` のグローバル CSS 変数（`src/styles/global.css`）で定義し、
  BaseLayout で `import` して各 module から `var(--…)` 参照する。リセットもそこに置く。

### 型/検証
- Workers の `env` 由来や外部入力は境界で [zod](./validation.instructions.md) で検証。
- ドメイン型は `@clarisse/domain`、i18n は `t()` でサーバ側解決（SPA にしない・SSR 維持）。
