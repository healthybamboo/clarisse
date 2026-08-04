// サイトマップの組み立て（純粋関数）。DB アクセスはエンドポイント側が行い、ここは整形だけを担う。

/**
 * サイトマップの 1 エントリ。
 * @property path - サイト内の絶対パス（先頭 `/`）。クエリを含んでよい。
 * @property lastModified - 最終更新日（ISO 8601）。分からなければ `null`。
 * @property priority - 相対的な重要度（0.0–1.0）。
 */
export interface SitemapEntry {
  path: string;
  lastModified: string | null;
  priority: number;
}

/**
 * サイトマップに載せる元データ（表示に必要なぶんだけ）。
 * @property slug - 記事の slug。
 * @property publishedAt - 公開日時（ISO 8601）。無ければ `null`。
 * @property categoryId - カテゴリ ID（一覧ページの URL に使う）。
 */
export interface SitemapTopic {
  slug: string;
  publishedAt: string | null;
  categoryId: string;
}

/**
 * サイトマップのエントリを組み立てる（純粋関数）。
 *
 * **1 ページ = 1 URL** にする。言語はリクエストごとに交渉して決まる（`Accept-Language` と cookie）ので、
 * `?lang=ja` のような変種を並べると同じ内容が別 URL として重複してしまう。
 *
 * `/map/<slug>` は載せない——`/issues/<slug>` と実質同じ内容を別の中心で見せるページなので、
 * 両方を出すと重複扱いになる。
 * @param topics - 公開済みの記事（{@link SitemapTopic}）。
 * @returns 重要度の高い順に並べたエントリ。
 */
export function buildSitemapEntries(topics: readonly SitemapTopic[]): SitemapEntry[] {
  const newest = topics.reduce<string | null>(
    (latest, topic) =>
      topic.publishedAt !== null && (latest === null || topic.publishedAt > latest)
        ? topic.publishedAt
        : latest,
    null,
  );
  // カテゴリ一覧は実在するカテゴリだけ（記事が 1 本も無いカテゴリのページを検索させても空振りになる）。
  const categoryIds = [...new Set(topics.map((topic) => topic.categoryId))].sort();

  return [
    { path: "/", lastModified: newest, priority: 1.0 },
    { path: "/list", lastModified: newest, priority: 0.8 },
    ...topics.map((topic) => ({
      path: `/issues/${topic.slug}`,
      lastModified: topic.publishedAt,
      priority: 0.7,
    })),
    ...categoryIds.map((id) => ({
      path: `/list?category=${encodeURIComponent(id)}`,
      lastModified: newest,
      priority: 0.5,
    })),
    { path: "/terms", lastModified: null, priority: 0.1 },
    { path: "/privacy", lastModified: null, priority: 0.1 },
    { path: "/citation", lastModified: null, priority: 0.1 },
    { path: "/ai", lastModified: null, priority: 0.1 },
    { path: "/contact", lastModified: null, priority: 0.1 },
  ];
}

/**
 * XML のテキストとして安全な形へ escape する。
 * @param value - 埋め込む文字列。
 * @returns escape 済みの文字列。
 */
function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * エントリをサイトマップ XML へ整形する（純粋関数）。
 *
 * `origin` の末尾スラッシュは落として連結する（`//issues/...` のような二重スラッシュを作らない）。
 * クエリを含むパスは `&` を escape する（生のままだと XML として壊れる）。
 * @param entries - 載せるエントリ。
 * @param origin - サイトの origin（例 `https://clarisse.news`）。
 * @returns サイトマップ XML の文字列。
 */
export function renderSitemapXml(entries: readonly SitemapEntry[], origin: string): string {
  const base = origin.replace(/\/+$/, "");
  const urls = entries
    .map((entry) => {
      const lastmod =
        entry.lastModified === null
          ? ""
          : `\n    <lastmod>${escapeXml(entry.lastModified.slice(0, 10))}</lastmod>`;
      return `  <url>\n    <loc>${escapeXml(`${base}${entry.path}`)}</loc>${lastmod}\n    <priority>${entry.priority.toFixed(1)}</priority>\n  </url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/**
 * `robots.txt` の本文を組み立てる（純粋関数）。
 *
 * 全ページのクロールを許し、サイトマップの場所を教える。**API だけは拾わせない**
 * （疎通確認用の JSON で、検索結果に出す意味がない）。
 * @param origin - サイトの origin。
 * @returns `robots.txt` の本文。
 */
export function renderRobotsTxt(origin: string): string {
  const base = origin.replace(/\/+$/, "");
  return `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${base}/sitemap.xml\n`;
}
