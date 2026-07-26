// gateway = 永続化への入口。ここだけが @clarisse/db（配信 D1 の型付き read）を import し、行型で返す。
// slug から因果グラフ描画に必要な行（トピック・カテゴリ・焦点ごとの枝・事象）を束ねて読む。
import {
  createReaderDb,
  readCategoryById,
  readEventBranches,
  readEventsByIds,
  readTopicBySlug,
  type schema,
} from "@clarisse/db";
import type { D1Database } from "@cloudflare/workers-types";

/** 事象グラフ（焦点ごとの展開済みの枝）から描画に必要な D1 の生行。 */
export interface CausalGraphRows {
  topic: schema.PTopicRow;
  category: schema.PCategoryRow | null;
  focalEventId: string;
  branches: schema.VEventBranchRow[];
  events: schema.PEventRow[];
}

/**
 * slug から事象グラフ経由で描画に必要な行を読む（設計: design/EVENT_GRAPH.md）。
 *
 * トピックが見つからない、または焦点が未設定の場合だけ `null`（ページは 404）。**枝が空でも
 * 404 にしない**——焦点そのものがトピックの中身なので、原因/未来がまだ無いトピック（生成直後・
 * 因果リンクが未保存/未 publish 等）でも中心だけ描く。i18n はこの層では解決しない（loader が行う）。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @param slug - トピックの slug。
 * @returns 束ねた {@link CausalGraphRows}。トピックが無い/焦点が未設定なら `null`。
 */
export async function fetchCausalGraphRows(
  d1: D1Database,
  slug: string,
): Promise<CausalGraphRows | null> {
  const db = createReaderDb(d1);
  const topic = await readTopicBySlug(db, slug);
  if (!topic?.focalEventId) return null;
  const branches = await readEventBranches(db, topic.focalEventId);
  const ids = [topic.focalEventId, ...branches.map((b) => b.eventId)];
  const [category, events] = await Promise.all([
    readCategoryById(db, topic.categoryId),
    readEventsByIds(db, ids),
  ]);
  return { topic, category, focalEventId: topic.focalEventId, branches, events };
}
