import { html } from "hono/html";
import type { HtmlEscapedString } from "hono/utils/html";

/**
 * admin ページの外枠（HTML shell + テーマ CSS）。
 * @param body - `<body>` に差し込む本文。
 * @returns 完成した HTML ドキュメント。
 */
export function layout(
  body: HtmlEscapedString | Promise<HtmlEscapedString>,
): HtmlEscapedString | Promise<HtmlEscapedString> {
  return html`<!doctype html>
    <html lang="ja">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Clarisse admin</title>
        <style>
          :root {
            --bg: #14120f; --surface: #1c1916; --line: #2c2823; --fg: #f5f1ea;
            --muted: #a49e93; --ember: #e0672f; --ok: #6fbf73; --bad: #e0672f;
          }
          * { box-sizing: border-box; }
          body {
            margin: 0; background: var(--bg); color: var(--fg);
            font: 14px/1.55 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
            padding: 28px 20px 60px; max-width: 860px; margin: 0 auto;
          }
          header { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; margin-bottom: 20px; }
          .brand { font-size: 11px; letter-spacing: 2px; color: var(--muted); }
          h1 { font-size: 20px; margin: 4px 0 0; font-weight: 600; }
          h2 { font-size: 15px; margin: 0 0 12px; }
          .right { display: flex; align-items: center; gap: 12px; }
          .badge { font-size: 12px; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--line); }
          .badge.ok { color: var(--ok); } .badge.warn { color: var(--ember); }
          .link { color: var(--ember); text-decoration: none; font-size: 13px; }
          .card { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 18px 18px; margin-bottom: 18px; }
          .cardhead { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
          .cardhead h2 { margin: 0; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
          label { display: flex; flex-direction: column; gap: 5px; font-size: 12px; color: var(--muted); }
          .wide { grid-column: 1 / -1; }
          input, textarea {
            background: #12100e; border: 1px solid var(--line); border-radius: 8px;
            color: var(--fg); padding: 9px 10px; font: inherit;
          }
          input:focus, textarea:focus { outline: none; border-color: var(--ember); }
          .actions { grid-column: 1 / -1; }
          button {
            background: #2a2620; color: var(--fg); border: 1px solid var(--line);
            border-radius: 8px; padding: 9px 16px; font: inherit; cursor: pointer;
          }
          button:hover { border-color: #4a443c; }
          button.primary { background: var(--ember); border-color: var(--ember); color: #17110c; font-weight: 600; }
          button:disabled { opacity: 0.45; cursor: not-allowed; }
          .flash { padding: 11px 14px; border-radius: 10px; margin-bottom: 18px; font-size: 13px; border: 1px solid; }
          .flash.ok { color: var(--ok); border-color: color-mix(in srgb, var(--ok) 45%, var(--line)); background: color-mix(in srgb, var(--ok) 8%, transparent); }
          .flash.bad { color: #f0b7a0; border-color: color-mix(in srgb, var(--bad) 45%, var(--line)); background: color-mix(in srgb, var(--bad) 8%, transparent); }
          table { width: 100%; border-collapse: collapse; font-size: 13px; }
          th { text-align: left; color: var(--muted); font-weight: 500; border-bottom: 1px solid var(--line); padding: 8px 8px; }
          td { border-bottom: 1px solid var(--line); padding: 10px 8px; vertical-align: top; }
          td .ja { color: var(--muted); font-size: 12px; }
          .pill { font-size: 11px; padding: 2px 8px; border: 1px solid var(--line); border-radius: 999px; color: var(--muted); }
          code { color: var(--fg); font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 12px; }
          time { color: var(--muted); font-variant-numeric: tabular-nums; font-size: 12px; }
          .empty { color: var(--muted); }
          footer { color: #6f6a61; font-size: 11px; margin-top: 24px; }
          @media (max-width: 620px) { .grid { grid-template-columns: 1fr; } }
        </style>
      </head>
      <body>
        ${body}
      </body>
    </html>`;
}
