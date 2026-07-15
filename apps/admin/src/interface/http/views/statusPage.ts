// 共有 UI（@clarisse/ui）の React コンポーネントを server render して HTML を組み立てる。
// admin の JSX ランタイムは hono/jsx なので、React 要素は createElement で作る（JSX を使わない）。
import { StatusBadge } from "@clarisse/ui";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { htmlPage } from "./layout.ts";

/**
 * admin トップページの HTML を組み立てる。
 *
 * 編集元（MariaDB）への到達状況を共有 UI の {@link StatusBadge} で表示し、オーサリング（`/issues`）への
 * 導線を出す。共有テーマ（Ember & Paper）で描画する。
 * @param dbOk - MariaDB へ到達できたなら `true`。
 * @returns 完全な HTML 文字列（`<!doctype html>` から始まる）。
 */
export function renderStatusPage(dbOk: boolean): string {
  const badge = renderToStaticMarkup(
    createElement(StatusBadge, {
      ok: dbOk,
      label: `MariaDB · ${dbOk ? "connected" : "unreachable"}`,
    }),
  );

  return htmlPage(
    "Admin",
    `<h1>Admin</h1>
<div class="status-row">${badge}</div>
<p class="meta">編集元（MariaDB）の死活。詳細は <code>/health</code>。</p>
<div class="home-actions"><a class="btn btn--ember" href="/issues">Issues を編集</a></div>`,
  );
}
