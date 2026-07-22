// 共有 UI（@clarisse/ui）のグローバル CSS（テーマトークン＋ .btn/.chip/.flash/.error 等）を
// exports 経由で解決し、起動時に 1 度だけ読んで HTML にインラインする。ページ固有の
// *.module.css は Vite の `?inline`（render.tsx）でスコープ済み文字列にするが、共有 CSS は
// グローバル（スコープ不要）なのでワークスペースの生ファイルとして実行時に読む。ファイル自体は
// Docker イメージにも同梱される（pnpm deploy が @clarisse/* を含める）。
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

/**
 * 共有 UI の CSS（テーマトークン＋コンポーネント＋admin コンソール）を連結して読み込む。
 *
 * 読み込み順に意味がある: `console.css` は `styles.css` の `.btn` 等を admin 内で上書きするため
 * 必ず最後に置く。
 * @returns `theme.css` / `styles.css` / `console.css` を連結した CSS 文字列。
 * @throws {Error} `@clarisse/ui` の CSS を解決・読込できない場合。
 */
function loadSharedCss(): string {
  const theme = readFileSync(require.resolve("@clarisse/ui/theme.css"), "utf8");
  const components = readFileSync(require.resolve("@clarisse/ui/styles.css"), "utf8");
  const console = readFileSync(require.resolve("@clarisse/ui/console.css"), "utf8");
  return `${theme}\n${components}\n${console}`;
}

/**
 * 共有 UI の CSS。プロセス起動時に 1 度だけ読み、以降は使い回す。
 */
export const sharedCss: string = loadSharedCss();
