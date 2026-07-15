import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import styles from "./ui.module.css";
import { sharedCss } from "./uiStyles.ts";

// CSS Modules（*.module.css）は esbuild が dist/main.css に集約する。実行時にそれを読んで inline する
// （ビルド前＝テスト時は存在しないので空にフォールバック）。
let moduleCss = "";
try {
  moduleCss = readFileSync(new URL("./main.css", import.meta.url), "utf8");
} catch {
  moduleCss = "";
}

/**
 * admin 共有の HTML シェル（React）。共有テーマ＋モジュール CSS をインラインする。
 * @param props.title - `<title>` とタブ名。
 * @param props.children - `<main>` 内に差し込む本文。
 * @returns シェルの React 要素。
 */
function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{`${title} · Clarisse admin`}</title>
        <style
          // biome-ignore lint/security/noDangerouslySetInnerHtml: 自前の CSS 文字列を inline する用途
          dangerouslySetInnerHTML={{ __html: `${sharedCss}\n${moduleCss}` }}
        />
      </head>
      <body>
        <div className={styles.page}>
          <main className={styles.wrap}>
            <div className={styles.brand}>Clarisse admin</div>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}

/**
 * React 本文を admin シェルで包んで完全な HTML 文字列へ描画する。
 * @param title - ページタイトル。
 * @param children - 本文の React 要素。
 * @returns `<!doctype html>` から始まる HTML 文字列。
 */
export function renderPage(title: string, children: ReactNode): string {
  return `<!doctype html>\n${renderToStaticMarkup(<Shell title={title}>{children}</Shell>)}`;
}
