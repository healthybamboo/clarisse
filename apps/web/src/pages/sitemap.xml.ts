import { createReaderDb, readTopicSitemapRows } from "@clarisse/db";
import type { APIRoute } from "astro";
import { buildSitemapEntries, renderSitemapXml } from "../server/loaders/sitemap";

export const prerender = false;

/** 検索エンジンにもエッジにも短時間だけ持たせる（記事は 1 日に何本も増える）。 */
const CACHE_CONTROL = "public, max-age=600, s-maxage=600";

/**
 * GET /sitemap.xml — 公開済みの記事とカテゴリ一覧を並べたサイトマップ。
 *
 * D1 の配信ビュー（`v_topic_card`）から作るので、**publish された記事だけ**が載る（下書きは出ない）。
 * 記事が増えるたびに内容が変わるため事前生成せず、都度組み立てて短時間キャッシュする。
 */
export const GET: APIRoute = async ({ locals, site }) => {
  const origin = site?.origin ?? "https://clarisse.news";
  try {
    const cards = await readTopicSitemapRows(createReaderDb(locals.runtime.env.DB));
    const xml = renderSitemapXml(
      buildSitemapEntries(
        cards.map((card) => ({
          slug: card.slug,
          publishedAt: card.publishedAt,
          categoryId: card.categoryId,
        })),
      ),
      origin,
    );
    return new Response(xml, {
      headers: { "content-type": "application/xml; charset=utf-8", "cache-control": CACHE_CONTROL },
    });
  } catch {
    // DB が読めないときも**空のサイトマップを 200 で返す**。500 を返すと検索エンジンが
    // 「サイトマップが壊れている」と学習してしまうので、中身が空のほうが害が小さい。
    return new Response(renderSitemapXml([], origin), {
      headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "no-store" },
    });
  }
};
