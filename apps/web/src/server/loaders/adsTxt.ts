// ads.txt の本文を組み立てる（純粋関数）。値は env から来るので、ここは整形だけを担う。

/** Google の広告システム識別子（ads.txt 仕様で固定。AdSense/AdX 共通）。 */
const GOOGLE_ADS_DOMAIN = "google.com";
/** Google の TAG-ID（ads.txt 仕様で固定値）。 */
const GOOGLE_TAG_ID = "f08c47fec0942fa0";

/**
 * `ads.txt` の本文を組み立てる（純粋関数）。
 *
 * 発行元 ID は `ca-pub-1234…` の形で渡ってくるが、**ads.txt に書くのは `pub-1234…`**
 * （`ca-` を外す）。ここを間違えると宣言が無効になり、置いていないのと同じになる。
 * @param client - AdSense の発行元 ID（`ca-pub-…`）。未設定なら `null`。
 * @returns ads.txt の本文。発行元 ID が無ければ空文字。
 */
export function renderAdsTxt(client: string | null): string {
  if (client === null || client.trim().length === 0) return "";
  const publisherId = client.trim().replace(/^ca-/, "");
  return `${GOOGLE_ADS_DOMAIN}, ${publisherId}, DIRECT, ${GOOGLE_TAG_ID}\n`;
}
