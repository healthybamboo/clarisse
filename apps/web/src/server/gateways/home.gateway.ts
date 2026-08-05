// gateway = 永続化への入口。ここだけが @clarisse/db（配信 D1 の型付き read）を import し、
// 行型で返す。UI/ページから D1 を直接触らせない（loader が束ね、page は描画するだけ）。
// D1 のクエリ構築は @clarisse/db に集約するので、web は drizzle を直接触らない。
//
// **画面に出すぶんだけ読む。** 以前は記事カードを全件読んでいたが、記事が増えるほど
// D1 → Worker の転送量と rows read がページビューに比例して膨らむ。読む量を表示量に一致させる。
import {
  type ContestedPointWithTopic,
  createReaderDb,
  readCategories,
  readContestedPoints,
  readRankingEntries,
  readTopicCards,
  readTopicCardsByCategories,
  type schema,
} from "@clarisse/db";
import type { D1Database } from "@cloudflare/workers-types";

/** トップのグリッドに出す記事数（リード 1 件＋グリッド 12 件）。 */
export const HOME_CARD_LIMIT = 13;
/** 「いま割れているイシュー」ティッカーに出す件数。横に流して読ませる帯なので多くは要らない。 */
export const HOME_CONTESTED_LIMIT = 8;
/** カテゴリ別見出しリストの 1 カテゴリあたりの件数。 */
export const HOME_CATEGORY_LIMIT = 5;

/** カテゴリ 1 つと、その最新記事。 */
export interface HomeCategoryRows {
  category: schema.PCategoryRow;
  cards: schema.VTopicCardRow[];
}

/** トップ表示に必要な D1 の生行（i18n は JSON 文字列のまま。解決は loader）。 */
export interface HomeRows {
  topicCards: schema.VTopicCardRow[];
  contestedPoints: ContestedPointWithTopic[];
  rankingEntries: schema.VRankingEntryRow[];
  categories: HomeCategoryRows[];
}

/**
 * トップページ用の派生ビュー行を D1 から型付きで読む。
 *
 * 記事カードは「速報 → 公開日時の新しい順」を {@link HOME_CARD_LIMIT} 件、カテゴリ別は
 * カテゴリごとに {@link HOME_CATEGORY_LIMIT} 件（`db.batch` で 1 往復）、割れている論点は
 * 「分析件数の多い順」に {@link HOME_CONTESTED_LIMIT} 件、ランキングは「順位の昇順」。
 * i18n はこの層では解決しない（loader）。
 *
 * カテゴリ一覧を先に引く必要があるので往復は 2 段になる（カテゴリ → 残り全部を並行）。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @returns トップに要る行を束ねた {@link HomeRows}。
 */
export async function fetchHomeRows(d1: D1Database): Promise<HomeRows> {
  const db = createReaderDb(d1);
  const categoryRows = await readCategories(db);
  const [topicCards, contestedPoints, rankingEntries, byCategory] = await Promise.all([
    readTopicCards(db, HOME_CARD_LIMIT),
    readContestedPoints(db, HOME_CONTESTED_LIMIT),
    readRankingEntries(db),
    readTopicCardsByCategories(
      db,
      categoryRows.map((category) => category.id),
      HOME_CATEGORY_LIMIT,
    ),
  ]);
  // 記事が 1 本も無いカテゴリは出さない（押しても空のページに着くだけの導線を作らない）。
  const categories = categoryRows
    .map((category, index) => ({ category, cards: byCategory[index] ?? [] }))
    .filter((entry) => entry.cards.length > 0);
  return { topicCards, contestedPoints, rankingEntries, categories };
}
