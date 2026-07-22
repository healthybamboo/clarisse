import type { ReactNode } from "react";
import styles from "../ui.module.css";
// `?inline` はスコープ済みの CSS 文字列（クラス名は上の class map と一致）を返す。Vite が dev では
// 都度変換し、prod（vite build）ではバンドルへ埋め込む。これを <style> に inline する。
import moduleCss from "../ui.module.css?inline";
import { sharedCss } from "../uiStyles.ts";
import { SearchIcon } from "./icons.tsx";
import { type NavKey, Sidebar } from "./Sidebar.tsx";

/**
 * コンソール 1 画面ぶんの外枠情報。
 * @property title `<title>` に出すページ名。
 * @property nav サイドバーでハイライトする現在地。
 * @property crumbs トップバーのパンくず。末尾（現在地）は `<b>` で強調する。
 * @property issueCount サイドバーのコンテンツ件数バッジ。
 * @property topbarExtra パンくずの右に置く補助表示（状態 pill など）。
 */
export interface ConsolePage {
  title: string;
  nav: NavKey;
  crumbs: ReactNode;
  issueCount?: number;
  topbarExtra?: ReactNode;
}

/**
 * admin コンソールの HTML シェル（サイドバー＋トップバー＋本文）。
 *
 * 共有テーマ・共通コンポーネント・コンソール CSS をまとめて `<style>` にインラインする
 * （admin は静的 SSR でクライアント JS を出さないため、外部 CSS を取りに行かせない）。
 * @param props.page - 外枠情報（{@link ConsolePage}）。
 * @param props.children - `.page` 内に差し込む本文。
 * @returns ドキュメント全体の React 要素。
 */
export function ConsoleShell({ page, children }: { page: ConsolePage; children: ReactNode }) {
  return (
    <html lang="ja">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{`${page.title} · Clarisse CONSOLE`}</title>
        <style
          // biome-ignore lint/security/noDangerouslySetInnerHtml: 自前の CSS 文字列を inline する用途
          dangerouslySetInnerHTML={{ __html: `${sharedCss}\n${moduleCss}` }}
        />
      </head>
      <body>
        <div className="app">
          <Sidebar current={page.nav} issueCount={page.issueCount} />
          <main className="main">
            <div className="topbar">
              <div className="crumbs">{page.crumbs}</div>
              <div className="grow" />
              {page.topbarExtra}
              <form className="search" method="get" action="/issues">
                <SearchIcon />
                <input
                  type="search"
                  name="q"
                  placeholder="コンテンツを検索…"
                  aria-label="コンテンツを検索"
                />
              </form>
            </div>
            <div className={`page ${styles.pageBody}`}>{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}
