// gateway = 永続化への入口。ここだけが @clarisse/db（配信 D1 の型付き read）を import し、行型で返す。
// トピックに紐づく意見マップ本体と、各媒体の立場（ビュー）を束ねて読む。
import {
  createReaderDb,
  readOpinionMapsByTopic,
  readOpinionStancesByMap,
  type schema,
} from "@clarisse/db";
import type { D1Database } from "@cloudflare/workers-types";

/** 1 論点の意見マップ本体＋各媒体の立場行（i18n は JSON 文字列のまま。解決は loader）。 */
export interface OpinionMapRows {
  map: schema.POpinionMapRow;
  stances: schema.VOpinionStanceRow[];
}

/** トピックに紐づく意見マップの生行一式。 */
export interface OpinionRows {
  maps: OpinionMapRows[];
}

/**
 * トピックの意見マップ（本体＋各媒体の立場）を D1 から型付きで読む。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @param topicId - 対象トピックの ID。
 * @returns 意見マップごとに本体と立場を束ねた {@link OpinionRows}。無ければ空。
 */
export async function fetchOpinionMaps(d1: D1Database, topicId: string): Promise<OpinionRows> {
  const db = createReaderDb(d1);
  const maps = await readOpinionMapsByTopic(db, topicId);
  const withStances = await Promise.all(
    maps.map(async (map) => ({ map, stances: await readOpinionStancesByMap(db, map.id) })),
  );
  return { maps: withStances };
}
