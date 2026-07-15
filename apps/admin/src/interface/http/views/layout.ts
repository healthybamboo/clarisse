import { sharedCss } from "./uiStyles.ts";

// 共有テーマ（Ember & Paper）のトークン・共通コンポーネント（.btn/.chip/.card）を使い、admin 固有の
// レイアウトだけをここに置く。地色・文字色・フォントは theme.css の body が担う（ここでは上書きしない）。
const LAYOUT_CSS = `
body { min-height:100dvh; display:flex; justify-content:center; padding:44px 22px; }
main { width:100%; max-width:920px; }
.brand { font-family:var(--mono); font-size:12px; letter-spacing:2px; color:var(--faint); text-transform:uppercase; }
h1 { font-family:var(--serif); font-size:26px; margin:6px 0 20px; font-weight:600; letter-spacing:.1px; }
.toolbar { display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; }
table { width:100%; border-collapse:collapse; background:var(--surface); border:1px solid var(--line);
  border-radius:var(--r-lg); overflow:hidden; box-shadow:var(--sh-1); }
th, td { text-align:left; padding:12px 15px; border-bottom:1px solid var(--hairline); font-size:14px; }
th { font-family:var(--mono); font-size:11px; letter-spacing:.05em; text-transform:uppercase;
  color:var(--muted); font-weight:500; }
tr:last-child td { border-bottom:none; }
td code { font-family:var(--mono); font-size:12.5px; color:var(--ink); }
.row-actions { display:flex; gap:8px; align-items:center; }
.row-actions form { margin:0; }
.empty { color:var(--muted); }
textarea { width:100%; min-height:400px; box-sizing:border-box; padding:14px; border-radius:var(--r-md);
  border:1px solid var(--line); background:var(--surface); color:var(--ink); font:13px/1.6 var(--mono); }
textarea:focus { outline:2px solid color-mix(in srgb, var(--ember) 45%, transparent); outline-offset:1px;
  border-color:var(--ember); }
.error { margin:12px 0; padding:12px 14px; border-radius:var(--r-md); white-space:pre-wrap; font-size:13px;
  border:1px solid color-mix(in srgb, var(--ember) 45%, transparent); background:var(--ember-tint); color:var(--ember-deep); }
.flash { margin:12px 0; padding:11px 14px; border-radius:var(--r-md); font-size:13px;
  border:1px solid color-mix(in srgb, var(--positive) 45%, transparent);
  background:color-mix(in srgb, var(--positive) 13%, transparent); color:var(--positive); }
.actions { display:flex; gap:10px; margin-top:16px; }
.meta { margin:16px 0 0; color:var(--muted); font-size:13px; }
.home-actions { margin-top:22px; }
code { font-family:var(--mono); font-size:.92em; background:color-mix(in srgb, var(--ink) 6%, transparent);
  padding:1px 6px; border-radius:6px; }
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
