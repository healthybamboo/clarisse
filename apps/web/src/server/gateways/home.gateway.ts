// gateway = 永続化への入口。ここだけが @clarisse/db（配信 D1 の型付き read）を import し、
// 行型で返す。UI/ページから D1 を直接触らせない（loader が束ね、page は描画するだけ）。
// D1 のクエリ構築は @clarisse/db に集約するので、web は drizzle を直接触らない。
import {
  createReaderDb,
  readContestedPoints,
  readRankingEntries,
  readTopicCards,
  type schema,
} from "@clarisse/db";
import type { D1Database } from "@cloudflare/workers-types";

/** トップ表示に必要な D1 の生行（i18n は JSON 文字列のまま。解決は loader）。 */
export interface HomeRows {
  topicCards: schema.VTopicCardRow[];
  contestedPoints: schema.VContestedPointRow[];
  rankingEntries: schema.VRankingEntryRow[];
}

/**
 * トップページ用の派生ビュー行を D1 から型付きで読む。
 *
 * 記事カードは「速報 → 公開日時の新しい順」、割れている論点は「分析件数の多い順」、ランキングは
 * 「順位の昇順」で返す（並びは @clarisse/db の read が保証）。i18n はこの層では解決しない（loader）。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @returns `v_topic_card` / `v_contested_point` / `v_ranking_entry` の行を束ねた {@link HomeRows}。
 */
export async function fetchHomeRows(d1: D1Database): Promise<HomeRows> {
  const db = createReaderDb(d1);
  const [topicCards, contestedPoints, rankingEntries] = await Promise.all([
    readTopicCards(db),
    readContestedPoints(db),
    readRankingEntries(db),
  ]);
  return { topicCards, contestedPoints, rankingEntries };
}
