import { sharedCss } from "./uiStyles.ts";

const LAYOUT_CSS = `
body { margin:0; min-height:100dvh; background:var(--bg); color:var(--fg);
  font:15px/1.6 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  display:flex; justify-content:center; padding:40px 20px; }
main { width:100%; max-width:900px; }
a { color:var(--fg); }
.brand { font-size:12px; letter-spacing:2px; color:var(--muted); text-transform:uppercase; }
h1 { font-size:22px; margin:6px 0 20px; font-weight:600; }
table { width:100%; border-collapse:collapse; }
th, td { text-align:left; padding:8px 10px; border-bottom:1px solid #3a2f24; font-size:14px; }
th { color:var(--muted); font-weight:500; }
.row-actions { display:flex; gap:8px; }
.btn { display:inline-block; padding:6px 12px; border-radius:8px; border:1px solid #4a3c2c;
  background:#241c15; color:var(--fg); font-size:13px; cursor:pointer; text-decoration:none; }
.btn-primary { background:#7a5a2c; border-color:#7a5a2c; }
.status { font-size:12px; padding:2px 8px; border-radius:999px; border:1px solid #4a3c2c; color:var(--muted); }
.status-PUBLISHED { color:#9fe0a0; border-color:#2f5a30; }
textarea { width:100%; min-height:360px; box-sizing:border-box; padding:12px; border-radius:10px;
  border:1px solid #4a3c2c; background:#1b1510; color:var(--fg);
  font:13px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; }
.error { margin:12px 0; padding:12px 14px; border-radius:10px; border:1px solid #6a2f2f;
  background:#2a1717; color:#f0b7b7; white-space:pre-wrap; font-size:13px; }
.flash { margin:12px 0; padding:10px 14px; border-radius:10px; border:1px solid #2f5a30;
  background:#182a18; color:#9fe0a0; font-size:13px; }
.toolbar { display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; }
.actions { display:flex; gap:10px; margin-top:14px; }
`;

/**
 * HTML をエスケープする（属性・本文に値を埋め込む前に必ず通す）。
 * @param value - 埋め込む生文字列。
 * @returns エスケープ済み文字列。
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * admin 共有の HTML シェルで本文を包む（共有 CSS をインライン）。
 * @param title - `<title>` とヘッダ見出し。
 * @param bodyHtml - `<main>` 内に差し込む HTML（呼び出し側でエスケープ済みにする）。
 * @returns 完全な HTML 文字列。
 */
export function htmlPage(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)} · Clarisse admin</title>
<style>${sharedCss}${LAYOUT_CSS}</style>
</head>
<body>
<main>
<div class="brand">Clarisse admin</div>
${bodyHtml}
</main>
</body>
</html>`;
}
