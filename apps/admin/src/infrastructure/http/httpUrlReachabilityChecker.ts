// Node 専用: 実 HTTP で URL の到達性を確かめる {@link UrlReachabilityChecker} 実装。
// AI 生成が返す出典 URL には 404 や壊れたリンクが混じりうるので、採用前にここで到達性を確かめる。
// referer は送らない（出典サイトに参照元を漏らさない）。判定は寛容側に倒す（生きている記事を過剰に
// 弾かないため、明確に壊れている合図だけを「到達不可」とする）。
import type { UrlReachabilityChecker } from "../../application/ports/urlReachabilityChecker.ts";

/** リクエストのタイムアウト（ms）。生きているサイトの応答には十分で、詰まっても抜けられる幅。 */
const FETCH_TIMEOUT_MS = 6000;

/** ネットワークエラー時の再試行回数（瞬断で生きたリンクを取りこぼさないための保険）。 */
const NETWORK_RETRIES = 1;

/** ボットに素朴な UA だと弾かれやすいので、ブラウザ相当の UA を送る。 */
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

/** 明確に「そのページは無い」を示すステータス。これだけを壊れたリンクとみなす。 */
const BROKEN_STATUSES = new Set([404, 410]);

/**
 * HTTP ステータスが「壊れたリンク」を示すかを判定する（純粋）。
 *
 * 404/410 のみを壊れたリンクとみなす。401/403/405/429（ボット遮断・ペイウォール）や 5xx（サーバ側の
 * 一時障害）はページ自体が存在しうるので壊れ扱いにしない。
 * @param status - HTTP ステータスコード。
 * @returns 壊れたリンクを示すなら `true`。
 */
export function isBrokenStatus(status: number): boolean {
  return BROKEN_STATUSES.has(status);
}

/**
 * 実 HTTP で到達性を確かめる {@link UrlReachabilityChecker}。
 *
 * `Range` を付けた GET でヘッダだけ受け取り（本文は読まない）、リダイレクトは追う。ネットワークエラーは
 * 1 度だけ再試行する。DI コンテナから registry ではなく直接解決するため引数を持たない（`@injectable`）。
 */
export class HttpUrlReachabilityChecker implements UrlReachabilityChecker {
  /**
   * URL が到達可能かを判定する。
   * @param url - 確かめる URL。
   * @returns 到達可能なら `true`、URL が不正・スキームが http(s) 以外・明確に壊れていれば `false`。
   */
  async isReachable(url: string): Promise<boolean> {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return false;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }

    for (let attempt = 0; attempt <= NETWORK_RETRIES; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const response = await fetch(parsed, {
          method: "GET",
          redirect: "follow",
          referrerPolicy: "no-referrer",
          headers: { "user-agent": USER_AGENT, accept: "*/*", range: "bytes=0-0" },
          signal: controller.signal,
        });
        // 応答が返った時点でホストは生きている。404/410 のときだけ壊れたリンクとみなす。
        return !isBrokenStatus(response.status);
      } catch {
        // DNS 解決失敗・接続不能・タイムアウト。最終試行なら壊れ扱い、そうでなければ再試行する。
        if (attempt === NETWORK_RETRIES) return false;
      } finally {
        clearTimeout(timer);
      }
    }
    return false;
  }
}
