import { PageHead } from "./layout/PageHead.tsx";

/**
 * 計測が未設定のときのアナリティクス画面。
 *
 * 押しても何も起きない導線を作らないために、**何が足りなくて何をすれば繋がるか**だけを出す。
 * 数字そのものは Cloudflare 側にあり、ここで作り直さない。
 * @returns 案内ページの React 要素。
 */
export function AnalyticsUnavailablePage() {
  return (
    <>
      <PageHead
        title="アナリティクス"
        description="閲覧数は Cloudflare Web Analytics が持っています。設定が済んでいればここからダッシュボードへ飛びます。"
      />
      <div className="panel">
        <div className="panel-b">
          <div className="error" role="alert">
            Cloudflare Web Analytics が未設定です。
          </div>
          <p className="hint">
            <code className="mono">CF_WEB_ANALYTICS_SITE_TAG</code>（ダッシュボードで発行される
            サイトタグ）と、publish 用の Cloudflare 設定（
            <code className="mono">CLOUDFLARE_ACCOUNT_ID</code> /{" "}
            <code className="mono">CLOUDFLARE_API_TOKEN</code>）が揃うと有効になります。API
            トークンには <code className="mono">Account Analytics:Read</code> が要ります。
          </p>
          <p className="hint">
            この設定は「いま読まれている」の順位を実際の閲覧数から作るためにも使います。未設定の間は
            順位が更新されません。
          </p>
        </div>
      </div>
    </>
  );
}
