// gateway = 永続化への入口。事象中心ページ `/map/<slug>` 用に、焦点まわりの近傍グラフを読む。
// 展開済みの枝（v_event_branch）は「イシューの焦点」しか持たないので、任意の事象を中心に据える
// ここではリンクをたどって幅優先で近傍を集める（再帰 SQL は書かない。設計: design/EVENT_GRAPH.md）。
import {
  createReaderDb,
  readCategoryById,
  readCausalLinksTouching,
  readEventBySlug,
  readEventsByIds,
  readTopicByFocalEvent,
  type schema,
} from "@clarisse/db";
import type { D1Database } from "@cloudflare/workers-types";

/** 焦点まわりの深さ（原因・未来ともこの段数まで展開する）。 */
export const EVENT_MAP_DEPTH = 3;

/** 事象中心ページ描画に必要な D1 の生行（i18n は JSON 文字列のまま。解決は loader）。 */
export interface EventMapRows {
  focal: schema.PEventRow;
  /** 焦点を代表トピックにしているトピック（パンくず・カテゴリ用）。無ければ `null`。 */
  topic: schema.PTopicRow | null;
  category: schema.PCategoryRow | null;
  events: schema.PEventRow[];
  links: schema.PCausalLinkRow[];
}

/**
 * slug の事象を中心に、深さ {@link EVENT_MAP_DEPTH} までの近傍グラフを読む。
 *
 * 事象が見つからなければ `null`（ページは 404 にする）。近傍は 1 段ずつリンクを広げて集め、端で
 * 切れたリンク（片端が近傍の外）は返さない（dangling を持ち込まない）。
 * @param d1 - Workers の D1 バインディング。
 * @param slug - 中心に据える事象の slug。
 * @returns 束ねた {@link EventMapRows}。事象が無ければ `null`。
 */
export async function fetchEventMapRows(
  d1: D1Database,
  slug: string,
): Promise<EventMapRows | null> {
  const db = createReaderDb(d1);
  const focal = await readEventBySlug(db, slug);
  if (!focal) return null;

  const collected = new Map<string, schema.PEventRow>([[focal.id, focal]]);
  const links = new Map<string, schema.PCausalLinkRow>();
  let frontier = [focal.id];

  for (let step = 0; step < EVENT_MAP_DEPTH && frontier.length > 0; step += 1) {
    const rows = await readCausalLinksTouching(db, frontier);
    const nextIds = new Set<string>();
    for (const row of rows) {
      links.set(row.id, row);
      for (const id of [row.fromEventId, row.toEventId]) {
        if (!collected.has(id)) nextIds.add(id);
      }
    }
    if (nextIds.size === 0) break;
    for (const row of await readEventsByIds(db, [...nextIds])) {
      collected.set(row.id, row);
    }
    frontier = [...nextIds];
  }

  const [topic] = await Promise.all([readTopicByFocalEvent(db, focal.id)]);
  const category = topic ? await readCategoryById(db, topic.categoryId) : null;
  const keptLinks = [...links.values()].filter(
    (link) => collected.has(link.fromEventId) && collected.has(link.toEventId),
  );
  return { focal, topic, category, events: [...collected.values()], links: keptLinks };
}
