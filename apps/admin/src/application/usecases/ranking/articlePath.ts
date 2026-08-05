// 計測が返すパスから記事の slug を取り出す純粋関数。
// reader の URL 設計（`/issues/<slug>`）を 1 箇所に閉じ込める。

/** 記事ページのパス（reader の `pages/issues/[slug].astro` に対応）。 */
const ARTICLE_PREFIX = "/issues/";

/**
 * 計測パスから記事の slug を取り出す。
 *
 * 記事ページ以外（トップ・一覧・規約など）は記事に紐づかないので `null` を返す。末尾スラッシュと
 * クエリ・ハッシュは落とす（同じ記事が別パスとして二重に数えられないようにする）。
 * `/issues/<slug>/<何か>` のような入れ子は記事そのものではないので採らない。
 * @param path - 計測が返したパス（例 `/issues/yen-160`）。
 * @returns 記事の slug。記事ページでなければ `null`。
 */
export function articleSlugOf(path: string): string | null {
  const withoutQuery = path.split(/[?#]/)[0] ?? "";
  if (!withoutQuery.startsWith(ARTICLE_PREFIX)) return null;
  const rest = withoutQuery.slice(ARTICLE_PREFIX.length).replace(/\/+$/, "");
  if (rest.length === 0 || rest.includes("/")) return null;
  return decodeSlug(rest);
}

/**
 * パス片を復号する（`%E5%86%86` のような符号化を戻す）。
 * @param value - パス片。
 * @returns 復号した文字列。復号できなければ元の文字列。
 */
function decodeSlug(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
