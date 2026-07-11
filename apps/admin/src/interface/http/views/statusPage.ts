// 共有 UI（@clarisse/ui）の React コンポーネントを server render して HTML を組み立てる。
// admin の JSX ランタイムは hono/jsx なので、React 要素は createElement で作る（JSX を使わない）。
import { StatusBadge } from "@clarisse/ui";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { sharedCss } from "./uiStyles.ts";

/** admin 固有のレイアウト（共有 CSS のトークンを参照する）。 */
const LAYOUT_CSS = `
body {
  margin: 0;
  min-height: 100dvh;
  background: radial-gradient(900px 480px at 50% -10%, #241c15, transparent 60%), var(--bg);
  color: var(--fg);
  font: 15px/1.6 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  display: flex;
  justify-content: center;
  padding: 48px 20px;
}
main { width: 100%; max-width: 640px; }
.brand { font-size: 13px; letter-spacing: 2px; color: var(--muted); text-transform: uppercase; }
.title { font-size: 26px; margin: 6px 0 20px; font-weight: 600; }
.meta { margin: 14px 0 0; color: var(--muted); font-size: 13px; }
`;

/**
 * admin トップページの HTML を組み立てる。
 *
 * 編集元（MariaDB）への到達状況を共有 UI の {@link StatusBadge} で表示する。
 * 共有 CSS はインラインするため、静的アセット配信は不要。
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

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Clarisse admin</title>
<style>${sharedCss}${LAYOUT_CSS}</style>
</head>
<body>
<main>
<div class="brand">Clarisse</div>
<h1 class="title">Admin</h1>
${badge}
<p class="meta">編集元（MariaDB）の死活を表示しています。詳細は <code>/health</code>。</p>
</main>
</body>
</html>`;
}
