import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { type ConsolePage, ConsoleShell } from "./layout/ConsoleShell.tsx";

/**
 * React 本文を admin コンソールのシェルで包んで完全な HTML 文字列へ描画する。
 * @param page - 外枠情報（タイトル・現在地・パンくず。{@link ConsolePage}）。
 * @param children - 本文の React 要素。
 * @returns `<!doctype html>` から始まる HTML 文字列。
 */
export function renderPage(page: ConsolePage, children: ReactNode): string {
  return `<!doctype html>\n${renderToStaticMarkup(<ConsoleShell page={page}>{children}</ConsoleShell>)}`;
}
