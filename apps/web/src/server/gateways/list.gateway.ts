// gateway = 永続化への入口。ここだけが @clarisse/db（配信 D1 の型付き read）を import し行型で返す。
// 記事一覧/検索は記事カード（v_topic_card）を読み、絞り込み・検索は loader が行う（少数件のため
// メモリ内フィルタで足りる。件数が増えたら @clarisse/db の絞り込み read に寄せる）。
import { createReaderDb, readTopicCards, type schema } from "@clarisse/db";
import type { D1Database } from "@cloudflare/workers-types";

/**
 * 記事一覧/検索用に記事カードを D1 から型付きで読む（速報 → 新着順）。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @returns `v_topic_card` の行配列。
 */
export async function fetchListRows(d1: D1Database): Promise<schema.VTopicCardRow[]> {
  return readTopicCards(createReaderDb(d1));
}
