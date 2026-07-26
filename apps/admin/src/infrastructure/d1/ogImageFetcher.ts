// 立場の出典記事から OG 画像（og:image）を取得する publish 時の運用契約＋実装。infra 固有なので
// 実装アダプタと同居させる（HealthProbe と同じ方針）。サーバ側 fetch は Referer を送らないため、
// 「refer を消す」要件は取得側でも満たす（reader 側は img の referrerpolicy=no-referrer で担保）。

/** 記事 URL から代表画像（og:image）を引く契約。 */
export interface OgImageFetcher {
  /**
   * 記事ページの og:image（無ければ twitter:image）を絶対 URL で返す。
   * @param articleUrl - 記事の URL。
   * @returns 画像の絶対 URL。取得・解析に失敗したら `null`（無理に埋めない）。
   */
  fetch(articleUrl: string): Promise<string | null>;
}

/** 取得のタイムアウト（ms）。publish を長引かせないよう短め。 */
const FETCH_TIMEOUT_MS = 4000;
/** 解析する HTML の先頭バイト数（og:image は <head> にあるので全文は要らない）。 */
const HEAD_BYTES = 65_536;

/**
 * HTML から og:image（無ければ twitter:image）の URL を取り出し、絶対 URL へ解決する。
 *
 * 属性順（property→content / content→property）とクォート種別のゆらぎを許容する。相対 URL は
 * `baseUrl` を基準に絶対化する。純粋関数なのでフェッチャ本体と切り離してテストできる。
 * @param html - ページの HTML（先頭のみでよい）。
 * @param baseUrl - 相対 URL 解決の基準（記事 URL）。
 * @returns 画像の絶対 URL。見つからない/不正なら `null`。
 */
export function extractOgImage(html: string, baseUrl: string): string | null {
  const head = html.slice(0, HEAD_BYTES);
  const candidates = [
    /<meta[^>]+property=["']og:image(?::url)?["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::url)?["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i,
  ];
  for (const re of candidates) {
    const raw = head.match(re)?.[1]?.trim();
    if (!raw) continue;
    try {
      const abs = new URL(raw, baseUrl);
      if (abs.protocol === "http:" || abs.protocol === "https:") return abs.toString();
    } catch {
      // 不正な URL は次の候補へ。
    }
  }
  return null;
}

/**
 * `fetch` で記事の og:image を引く {@link OgImageFetcher} 実装（Node/Workers 標準の fetch）。
 *
 * 失敗（ネットワーク・タイムアウト・非 2xx・画像なし）はすべて `null` に倒す（publish を止めない）。
 * `Range` で先頭だけ要求してペイロードを抑える（サーバが無視したら全文が来るが解析は先頭のみ）。
 */
export class HttpOgImageFetcher implements OgImageFetcher {
  /**
   * 記事の og:image を取得する。
   * @param articleUrl - 記事 URL。
   * @returns 画像の絶対 URL。取得・解析に失敗したら `null`。
   */
  async fetch(articleUrl: string): Promise<string | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await globalThis.fetch(articleUrl, {
        signal: controller.signal,
        redirect: "follow",
        // Referer は付けない（サーバ fetch は既定で送らない）。UA/Accept/Range だけ付ける。
        headers: {
          "user-agent": "clarisse-bot/1.0 (+https://clarisse.news)",
          accept: "text/html,application/xhtml+xml",
          range: `bytes=0-${HEAD_BYTES - 1}`,
        },
      });
      if (!res.ok && res.status !== 206) return null;
      const html = await res.text();
      return extractOgImage(html, articleUrl);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
