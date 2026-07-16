// gateway = 永続化への入口。ここだけが @clarisse/db（配信 D1 の型付き read）を import し、行型で返す。
// slug から因果マップ描画に必要な行（トピック・カテゴリ・マップ・ノード・エッジ）を束ねて読む。
import {
  createReaderDb,
  readCategoryById,
  readCausalEdges,
  readCausalMapByTopic,
  readCausalNodes,
  readTopicBySlug,
  type schema,
} from "@clarisse/db";
import type { D1Database } from "@cloudflare/workers-types";

/** 因果マップページ描画に必要な D1 の生行（i18n は JSON 文字列のまま。解決は loader）。 */
export interface CausalMapRows {
  topic: schema.PTopicRow;
  category: schema.PCategoryRow | null;
  map: schema.PCausalMapRow;
  nodes: schema.PCausalNodeRow[];
  edges: schema.PCausalEdgeRow[];
}

/**
 * slug から因果マップ描画に必要な行を型付きで読む。
 *
 * トピックまたは因果マップが見つからなければ `null`（ページは 404 にする）。i18n はこの層では
 * 解決しない（loader が行う）。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @param slug - トピックの slug。
 * @returns 束ねた {@link CausalMapRows}。トピック/マップが無ければ `null`。
 */
export async function fetchCausalMapRows(
  d1: D1Database,
  slug: string,
): Promise<CausalMapRows | null> {
  const db = createReaderDb(d1);
  const topic = await readTopicBySlug(db, slug);
  if (!topic) return null;
  const map = await readCausalMapByTopic(db, topic.id);
  if (!map) return null;
  const [category, nodes, edges] = await Promise.all([
    readCategoryById(db, topic.categoryId),
    readCausalNodes(db, map.id),
    readCausalEdges(db, map.id),
  ]);
  return { topic, category, map, nodes, edges };
}
