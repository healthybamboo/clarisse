import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import styles from "./ui.module.css";
// `?inline` はスコープ済みの CSS 文字列（クラス名は上の class map と一致）を返す。Vite が dev では
// 都度変換し、prod（vite build）ではバンドルへ埋め込む。これを <style> に inline する。
import moduleCss from "./ui.module.css?inline";
import { sharedCss } from "./uiStyles.ts";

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
            <nav className={styles.nav} aria-label="admin">
              <a href="/issues">Issues</a>
              <a href="/outlets">媒体</a>
            </nav>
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
