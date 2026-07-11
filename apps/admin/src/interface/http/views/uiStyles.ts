// admin はバンドラを持たない（tsx で直接実行）ため CSS を import できない。
// 共有 UI（@clarisse/ui）の CSS を exports 経由で解決し、起動時に 1 度だけ読んで HTML に
// インラインする。ファイル自体は Docker イメージにも同梱される（pnpm deploy が @clarisse/* を含める）。
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

/**
 * 共有 UI の CSS（テーマトークン＋コンポーネント）を連結して読み込む。
 * @returns `theme.css` と `styles.css` を連結した CSS 文字列。
 * @throws {Error} `@clarisse/ui` の CSS を解決・読込できない場合。
 */
function loadSharedCss(): string {
  const theme = readFileSync(require.resolve("@clarisse/ui/theme.css"), "utf8");
  const components = readFileSync(require.resolve("@clarisse/ui/styles.css"), "utf8");
  return `${theme}\n${components}`;
}

/**
 * 共有 UI の CSS。プロセス起動時に 1 度だけ読み、以降は使い回す。
 */
export const sharedCss: string = loadSharedCss();
