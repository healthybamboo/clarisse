// loader = ページ用にデータを束ねる。事象中心ページ `/map/<slug>` 用に、近傍グラフから
// 「中心の事象を焦点にした因果マップ」を組み立てる。原因/未来は中心からの向きで導出する
// （設計: design/EVENT_GRAPH.md）。ビューモデルは causalMap.viewModel.ts を共用する。
import { CausalLinkMapper, EventMapper } from "@clarisse/db";
import {
  EpistemicLabel,
  type EventBranch,
  EventDirection,
  EventGraph,
  ImageProvenance,
} from "@clarisse/domain";
import { type Locale, t } from "@clarisse/i18n";
import type { D1Database } from "@cloudflare/workers-types";
import { formatPublishedDate } from "../../lib/publishedDate";
import {
  EVENT_MAP_DEPTH,
  type EventMapRows,
  fetchEventMapRows,
} from "../gateways/eventMap.gateway";
import { kindLabel } from "./causalMap.loader";
import type { CausalMapView, CausalNodeView } from "./causalMap.viewModel";
import { resolveHeroImageUrl } from "./heroImage.resolve";

const eventMapper = new EventMapper();
const linkMapper = new CausalLinkMapper();

/**
 * 近傍グラフの行から、中心の事象を焦点にした因果マップのビューモデルを組み立てる（純粋・DB 非依存）。
 *
 * 焦点から原因側・未来側へ {@link EventGraph.branches} でたどり、i18n を解決する。カテゴリ・パンくずは
 * 焦点を代表トピックにしているトピックがあればそこから引く（無ければ空欄）。
 * @param rows - {@link EventMapRows}。
 * @param locale - 解決するロケール。
 * @returns 解決済みの {@link CausalMapView}。
 */
export function buildEventMapView(rows: EventMapRows, locale: Locale): CausalMapView {
  const graph = new EventGraph({
    events: rows.events.map((row) => eventMapper.map(row)),
    links: rows.links.map((row) => linkMapper.map(row)),
  });

  const toView = (branch: EventBranch): CausalNodeView => ({
    id: branch.event.id,
    slug: branch.event.slug.value,
    title: t(branch.event.title, locale),
    description: t(branch.event.description, locale),
    confidence: branch.event.confidence.value,
    kindLabel: kindLabel(branch.event.label, locale),
    isContested: branch.event.label === EpistemicLabel.Disputed,
    edgeWeight: branch.weight,
    sources: branch.event.sources.map((source) => ({
      outlet: source.outlet,
      title: source.title,
      url: source.url,
      note: t(source.note, locale),
      // 事象の出典に og:image は持たせていない（記事側だけが持つ）。型を満たすため明示する。
      imageUrl: null,
    })),
    children: branch.children.map(toView),
  });

  const heroImageUrl = resolveHeroImageUrl(
    rows.topic?.heroImageUrl ?? null,
    rows.topic?.heroImageCreditOutlet ?? null,
    rows.topic?.heroImageCreditUrl ?? null,
  );

  const causes = graph.branches(rows.focal.id, EventDirection.Cause, EVENT_MAP_DEPTH);
  const futures = graph.branches(rows.focal.id, EventDirection.Future, EVENT_MAP_DEPTH);
  const countTree = (branches: readonly EventBranch[]): number =>
    branches.reduce((sum, branch) => sum + 1 + countTree(branch.children), 0);

  return {
    slug: rows.focal.slug,
    topicId: rows.topic?.id ?? "",
    focalEventId: rows.focal.id,
    topicTitle: t(rows.focal.title, locale),
    lead: t(rows.focal.description, locale),
    categoryId: rows.category?.id ?? "",
    categoryName: rows.category ? t(rows.category.name, locale) : "",
    categoryColorToken: rows.category?.colorToken ?? "--muted",
    heroImageUrl,
    // 出さない画像に「AI生成画像」と添えても指すものが無い（落ちた行は代替ビジュアルになる）。
    heroImageAiGenerated:
      heroImageUrl !== null && rows.topic?.heroImageProvenance === ImageProvenance.AiGenerated,
    publishedAt: rows.topic?.publishedAt ?? null,
    publishedAtLabel: formatPublishedDate(rows.topic?.publishedAt ?? null, locale),
    causeRoots: causes.map(toView),
    futureRoots: futures.map(toView),
    causeCount: countTree(causes),
    futureCount: countTree(futures),
  };
}

/**
 * slug から事象中心ページ用データを取得して解決する。
 *
 * 事象が見つからない、または D1 に到達できない場合は `null`（ページは 404 にする）。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @param slug - 中心に据える事象の slug。
 * @param locale - 解決するロケール（既定は `en`）。
 * @returns 解決済みの {@link CausalMapView}。無ければ `null`。
 */
export async function loadEventMapView(
  d1: D1Database,
  slug: string,
  locale: Locale = "en",
): Promise<CausalMapView | null> {
  try {
    const rows = await fetchEventMapRows(d1, slug);
    return rows ? buildEventMapView(rows, locale) : null;
  } catch {
    return null;
  }
}
