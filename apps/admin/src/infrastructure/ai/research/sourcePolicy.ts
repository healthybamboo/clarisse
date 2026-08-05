// 引用してよいソースかどうかの判定（純粋関数）。web 検索の結果をそのまま引用候補にすると、
// ニュースポータル（Yahoo!ニュース等）の転載ページが混ざる。転載は**原典ではない**ので落とす。

/**
 * 引用元として認めないホスト（ニュースポータル・アグリゲータ）。
 *
 * これらは他社記事を転載・見出しだけ集約している配信先で、記事の書き手ではない。
 * 例えば朝日新聞の記事を `news.yahoo.co.jp` の URL で引用すると、**出所として朝日新聞を名乗りながら
 * リンク先はヤフー**という食い違いが起きる。しかも転載は期限が来ると消えるのでリンクも切れる。
 * 原典（媒体自身の記事ページ）を引かせる。
 *
 * ホスト名そのもの、またはそのサブドメインに一致したら除外する。
 */
const AGGREGATOR_HOSTS: readonly string[] = [
  "news.yahoo.co.jp",
  "headlines.yahoo.co.jp",
  "news.yahoo.com",
  "finance.yahoo.com",
  "news.google.com",
  "msn.com",
  "smartnews.com",
  "newspicks.com",
  "news.livedoor.com",
  "news.nifty.com",
  "news.infoseek.co.jp",
  "news.goo.ne.jp",
  "topics.smt.docomo.ne.jp",
  "article.auone.jp",
  "apple.news",
  "flipboard.com",
  "reddit.com",
  "news.ycombinator.com",
];

/**
 * ニュースポータル（転載・集約）の URL かどうかを判定する。
 * @param url - 判定する URL。
 * @returns ポータルなら `true`。URL として読めない場合は `false`（判定できないものは落とさない）。
 */
export function isAggregatorUrl(url: string): boolean {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return false;
  }
  return AGGREGATOR_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
}

/**
 * 引用候補からニュースポータルの URL を取り除く。
 *
 * ここで落とすと、その媒体のソースが 1 件も残らないことがある。**それでよい**——原典を示せない
 * 引用を載せるより、その媒体を落とす方がよい。
 * @param sources - web 検索が拾ったソース。
 * @returns ポータルを除いたソース（並びは元のまま）。
 */
export function withoutAggregators<T extends { url: string }>(sources: readonly T[]): T[] {
  return sources.filter((source) => !isAggregatorUrl(source.url));
}

/**
 * 検索役へ渡す「原典を引け」という共通の指示文。
 *
 * プロンプトでも指示し、結果でも {@link withoutAggregators} で落とす（二重に効かせる）。
 * 指示だけでは守られないことがあり、フィルタだけだと**その媒体のソースが丸ごと消える**ので、
 * 先に原典を探させる方が結果が良い。
 */
export const ORIGINAL_SOURCE_RULE = `Cite the outlet's own article, never a news portal or aggregator. If a story surfaces via Yahoo!ニュース (news.yahoo.co.jp), Google News, MSN, SmartNews, livedoor, Apple News, Flipboard, or Reddit, treat that as a pointer only: search again for the same story on the originating outlet's own site (e.g. asahi.com, nikkei.com, nhk.or.jp) and cite that URL. Portal reprints are not the source of record and are taken down after a few weeks, so their links rot.`;
