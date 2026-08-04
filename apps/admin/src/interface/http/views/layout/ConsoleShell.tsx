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
 * @property draftCount サイドバーの下書き件数バッジ。未指定・`0` なら出さない。
 * @property topbarExtra パンくずの右に置く補助表示（状態 pill など）。
 */
export interface ConsolePage {
  title: string;
  nav: NavKey;
  crumbs: ReactNode;
  draftCount?: number;
  topbarExtra?: ReactNode;
}

/**
 * admin コンソールの HTML シェル（サイドバー＋トップバー＋本文）。
 *
 * 共有テーマ・共通コンポーネント・コンソール CSS をまとめて `<style>` にインラインする
 * （admin は静的 SSR・ハイドレーションしないため、外部 CSS を取りに行かせない）。
 *
 * 例外として、次の 2 つだけ最小の vanilla スクリプト（progressive enhancement。JS 無効でも
 * 従来通り動く）を inline する: 生成/配信など時間のかかる POST・遷移の「実行中」オーバーレイ
 * （{@link BUSY_OVERLAY_SCRIPT}）と、ファイル選択などの「選んだ時点で送信」
 * （{@link AUTO_SUBMIT_SCRIPT}）。フレームワークのハイドレーションはしない方針は維持する。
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
          <Sidebar current={page.nav} draftCount={page.draftCount} />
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

        {/* 生成/配信などの長い処理の「実行中」を伝える全画面オーバーレイ（既定は非表示）。 */}
        <div className="genbusy" id="genbusy" aria-hidden="true" aria-live="polite">
          <div className="genbusy-card">
            <div className="genbusy-spinner" aria-hidden="true" />
            <div className="genbusy-label" id="genbusy-label">
              処理しています…
            </div>
            <div className="genbusy-sub">
              AI の処理は数十秒かかることがあります。このタブは閉じずにお待ちください。
            </div>
          </div>
        </div>

        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: 自前の最小スクリプトを inline する用途
          dangerouslySetInnerHTML={{ __html: BUSY_OVERLAY_SCRIPT }}
        />
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: 自前の最小スクリプトを inline する用途
          dangerouslySetInnerHTML={{ __html: AUTO_SUBMIT_SCRIPT }}
        />
      </body>
    </html>
  );
}

/**
 * 「実行中」オーバーレイを出す最小の vanilla スクリプト（progressive enhancement）。
 *
 * フォーム送信・リンク遷移の宛先 URL を見て、時間のかかる生成/配信のときだけオーバーレイを出す。
 * ビュー側に手を入れずに済むよう、`action`/`href` のパターンで判定する。JS 無効でも従来通り動く
 * （オーバーレイが出ないだけ）。bfcache の戻りでは `pageshow` で必ず隠す。
 *
 * ただし「バックグラウンドで生成」（`name="mode" value="background"` の送信ボタン）で送ったときは
 * 出さない ——待たせない導線なので「このタブを閉じずにお待ちください」は誤案内になる。
 */
const BUSY_OVERLAY_SCRIPT = `(function(){
  var o=document.getElementById('genbusy');if(!o)return;
  var l=document.getElementById('genbusy-label');
  var F=[
    [/\\/issues\\/generate$/,'下書きを生成しています…'],
    [/\\/issues\\/generate-batch$/,'選択した話題をまとめて生成しています…'],
    [/\\/opinion-maps\\/generate$/,'意見マップを生成しています…'],
    [/\\/issues\\/[^/]+\\/expand$/,'AI が原因・未来を広げています…'],
    [/\\/events\\/[^/]+\\/expand$/,'AI が原因・未来を広げています…'],
    [/\\/events\\/[^/]+\\/extract-issue$/,'イシューを起こしています…'],
    [/\\/issues\\/[^/]+\\/hero\\/generate$/,'AI が記事の画像を描いています…'],
    [/\\/issues\\/[^/]+\\/hero$/,'画像をアップロードしています…'],
    [/\\/issues\\/[^/]+\\/go-live$/,'公開して配信しています…'],
    [/\\/issues\\/[^/]+\\/unpublish$/,'配信から取り下げています…'],
    [/\\/issues\\/[^/]+\\/publish$/,'配信キャッシュへ反映しています…'],
    [/\\/issues\\/publish-all$/,'全件を再配信しています…'],
    [/\\/opinion-maps\\/[^/]+\\/publish$/,'意見マップを配信しています…']
  ];
  function show(t){if(l)l.textContent=t;o.classList.add('genbusy--on');o.setAttribute('aria-hidden','false');}
  function hide(){o.classList.remove('genbusy--on');o.setAttribute('aria-hidden','true');}
  document.addEventListener('submit',function(e){
    var f=e.target;if(!f||!f.getAttribute)return;
    var s=e.submitter;
    if(s&&s.name==='mode'&&s.value==='background')return;
    var a=f.getAttribute('action')||location.pathname;
    for(var i=0;i<F.length;i++){if(F[i][0].test(a)){show(F[i][1]);return;}}
  },true);
  document.addEventListener('click',function(e){
    var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a)return;
    var h=a.getAttribute('href')||'';
    if(/\\/issues\\/trends(\\?|$)/.test(h))show('いまのトレンドを取得しています…');
  });
  window.addEventListener('pageshow',hide);
})();`;

/**
 * `data-autosubmit` を付けた入力を「選んだ時点で送信」にする最小の vanilla スクリプト。
 *
 * ファイル選択のように「選ぶ＝意思決定が済んでいる」入力で、送信ボタンを押させる 2 段階をなくす。
 * `requestSubmit()` で送るので `submit` イベントが飛び、{@link BUSY_OVERLAY_SCRIPT} の実行中
 * オーバーレイもそのまま出る。併せて `data-autosubmit-fallback` を付けた送信ボタンを隠す
 * （JS 有効なら不要なため）。JS 無効ならボタンが残るので、従来どおり 2 段階で送信できる。
 */
const AUTO_SUBMIT_SCRIPT = `(function(){
  document.addEventListener('change',function(e){
    var i=e.target;
    if(!i||!i.matches||!i.matches('[data-autosubmit]'))return;
    if(i.type==='file'&&(!i.files||i.files.length===0))return;
    var f=i.form;if(!f)return;
    if(f.requestSubmit)f.requestSubmit();else f.submit();
  });
  var b=document.querySelectorAll('[data-autosubmit-fallback]');
  for(var i=0;i<b.length;i++)b[i].style.display='none';
})();`;
