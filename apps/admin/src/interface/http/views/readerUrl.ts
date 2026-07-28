// admin から reader（公開ページ）の URL を組み立てる純粋関数。基底 URL は env 由来の設定値を
// composition root 経由で受け取り、ビューは props で渡されたものを使う（ビューが env を読まない）。

/**
 * reader のイシュー詳細ページ（`/issues/<slug>`）の絶対 URL を組み立てる。
 *
 * reader のルーティングは `apps/web/src/pages/issues/[slug].astro`＝`/issues/<slug>`。
 * 基底 URL の末尾スラッシュは正規化する（`https://x/` でも `https://x` でも同じ結果）。
 * @param baseUrl - reader の基底 URL（`READER_BASE_URL` 由来）。未設定なら `null`。
 * @param slug - イシューの slug（URL セグメント 1 つ分）。
 * @returns 公開ページの絶対 URL。基底 URL が未設定（`null`・空文字）か slug が空なら `null`。
 */
export function readerIssueUrl(baseUrl: string | null, slug: string): string | null {
  const base = (baseUrl ?? "").trim().replace(/\/+$/, "");
  const path = slug.trim();
  if (base === "" || path === "") return null;
  return `${base}/issues/${path}`;
}
