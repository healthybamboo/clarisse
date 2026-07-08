import type { AuthoredIssue } from "@clarisse/domain";
import { html, raw } from "hono/html";
import type { HtmlEscapedString } from "hono/utils/html";
import { layout } from "./layout.ts";

/**
 * 画面上部に出す一時メッセージ（無ければ `null`）。
 */
export type Flash = { ok: boolean; msg: string } | null;

/**
 * ビューに渡す表示専用の設定。
 * @property readerUrl reader のリンク先 URL。
 * @property d1Target 現在の D1 送出先（local/remote）。
 */
export interface IssuesPageConfig {
  readerUrl: string;
  d1Target: string;
}

/**
 * issue 一覧＋作成フォーム＋publish ボタンのページを描画する。
 * @param issues - 表示する {@link AuthoredIssue}。
 * @param flash - 直前操作の結果メッセージ（無ければ `null`）。
 * @param cfg - reader URL と D1 target。
 * @returns 完成した HTML。
 */
export function renderIssuesPage(
  issues: AuthoredIssue[],
  flash: Flash,
  cfg: IssuesPageConfig,
): HtmlEscapedString | Promise<HtmlEscapedString> {
  const rows = issues.map(
    (it) => html`
      <tr>
        <td><code>${it.slug}</code></td>
        <td>${it.titleEn}<br /><span class="ja">${it.titleJa}</span></td>
        <td><span class="pill">${it.category}</span></td>
        <td><time>${it.publishedAt}</time></td>
      </tr>
    `,
  );

  return layout(html`
    <header>
      <div>
        <div class="brand">CLARISSE · admin</div>
        <h1>編集元 → D1 publish</h1>
      </div>
      <div class="right">
        <span class="badge ${cfg.d1Target === "remote" ? "warn" : "ok"}">D1 target · ${cfg.d1Target}</span>
        <a class="link" href="${cfg.readerUrl}" target="_blank" rel="noreferrer">reader ↗</a>
      </div>
    </header>

    ${flash ? html`<div class="flash ${flash.ok ? "ok" : "bad"}">${flash.msg}</div>` : raw("")}

    <section class="card">
      <h2>新規 issue（MariaDB に保存）</h2>
      <form method="post" action="/issues" class="grid">
        <label>slug<input name="slug" required placeholder="yen-breaks-160" pattern="[a-z0-9-]+" /></label>
        <label>category<input name="category" value="news" required /></label>
        <label>title (EN)<input name="title_en" required placeholder="Yen breaks 160 to the dollar" /></label>
        <label>title (JA)<input name="title_ja" required placeholder="円、1ドル160円突破" /></label>
        <label class="wide">summary (EN)<textarea name="summary_en" rows="2"></textarea></label>
        <label class="wide">summary (JA)<textarea name="summary_ja" rows="2"></textarea></label>
        <div class="actions"><button type="submit">MariaDB に保存</button></div>
      </form>
    </section>

    <section class="card">
      <div class="cardhead">
        <h2>MariaDB の issues（${String(issues.length)}）</h2>
        <form method="post" action="/publish">
          <button type="submit" class="primary" ${issues.length === 0 ? "disabled" : ""}>
            D1 へ publish →
          </button>
        </form>
      </div>
      ${
        issues.length === 0
          ? html`<p class="empty">まだありません。上のフォームから追加してください。</p>`
          : html`
            <table>
              <thead>
                <tr><th>slug</th><th>title</th><th>category</th><th>published</th></tr>
              </thead>
              <tbody>
                ${rows}
              </tbody>
            </table>
          `
      }
    </section>

    <footer>
      publish は <code>wrangler d1 execute</code> 経由（local=--local / prod=--remote）。
      reader は D1 をリクエスト毎に SSR で読む。
    </footer>
  `);
}
