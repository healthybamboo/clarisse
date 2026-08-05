// loader = ページ用にデータを束ねる。ページはこれを呼ぶだけ（D1 は gateway 経由で触る）。
// 焦点ごとに展開済みの枝（direction）から原因ツリー（上）／未来ツリー（下）を組み立て、i18n を解決する。
// ビューモデルの型は causalMap.viewModel.ts に分離（ロジックと型定義を混ぜない）。
import type { schema } from "@clarisse/db";
import { EpistemicLabel, EventDirection, ImageProvenance } from "@clarisse/domain";
import type { I18nText, Locale } from "@clarisse/i18n";
import { t } from "@clarisse/i18n";
import type { D1Database } from "@cloudflare/workers-types";
import { formatPublishedDate } from "../../lib/publishedDate";
import { type CausalGraphRows, fetchCausalGraphRows } from "../gateways/causalMap.gateway";
import type { CausalMapView, CausalNodeView, SourceView } from "./causalMap.viewModel";
import { resolveHeroImageUrl } from "./heroImage.resolve";

/** `p_causal_node.sources` 列 1 要素の形（publish が書いた JSON）。 */
interface SourceJson {
  outlet: string;
  title: string;
  url: string;
  note: I18nText;
  /** 記事の代表画像（og:image）。取れていない出典・旧データには無い。 */
  imageUrl?: string | null;
}

/**
 * `sources` JSON 列を読者向けの {@link SourceView} 配列へ解決する。
 * @param raw - `p_causal_node.sources`（JSON 文字列 or `null`）。
 * @param locale - 解決するロケール。
 * @returns 解決済みの出典配列。列が空・壊れていれば空配列。
 */
export function resolveSources(raw: string | null, locale: Locale): SourceView[] {
  if (!raw) return [];
  try {
    const items = JSON.parse(raw) as SourceJson[];
    return items.map((s) => ({
      outlet: s.outlet,
      title: s.title,
      url: s.url,
      note: t(s.note, locale),
      imageUrl: s.imageUrl ?? null,
    }));
  } catch {
    return [];
  }
}

/** 認識ラベル（{@link EpistemicLabel}）→ 表示名。 */
const KIND_LABEL: Readonly<Record<EpistemicLabel, I18nText>> = {
  [EpistemicLabel.Fact]: { en: "Fact", ja: "事実" },
  [EpistemicLabel.Background]: { en: "Background", ja: "背景" },
  [EpistemicLabel.Prediction]: { en: "Prediction", ja: "予測" },
  [EpistemicLabel.Disputed]: { en: "Disputed", ja: "諸説あり" },
};

/**
 * 認識ラベルの文字列を指定ロケールの表示名へ解決する（未知値はそのまま返す）。
 * @param label - `p_causal_node.epistemic_label`（{@link EpistemicLabel} の値）。
 * @param locale - 解決するロケール。
 * @returns 表示名（事実/背景/予測/諸説あり 等）。
 */
export function kindLabel(label: string, locale: Locale): string {
  const text = KIND_LABEL[label as EpistemicLabel];
  return text ? t(text, locale) : label;
}

/**
 * 事象グラフの行から因果マップのビューモデルを組み立てる（純粋・DB 非依存）。
 *
 * 枝（`v_event_branch`）は publish 時に焦点から展開済みなので、ここでは `parent_event_id` で
 * 入れ子にし直すだけでよい。原因/未来の振り分けは行の `direction`（＝中心から見た向き）に従う。
 * @param rows - {@link CausalGraphRows}。
 * @param locale - 解決するロケール。
 * @returns 解決済みの {@link CausalMapView}。
 */
export function buildCausalGraphView(rows: CausalGraphRows, locale: Locale): CausalMapView {
  const { topic, category, focalEventId, branches, events } = rows;
  const eventById = new Map(events.map((event) => [event.id, event]));

  const childrenByParent = new Map<string, schema.VEventBranchRow[]>();
  for (const branch of branches) {
    const list = childrenByParent.get(branch.parentEventId) ?? [];
    list.push(branch);
    childrenByParent.set(branch.parentEventId, list);
  }

  const toView = (branch: schema.VEventBranchRow): CausalNodeView | null => {
    const event = eventById.get(branch.eventId);
    if (!event) return null;
    return {
      id: event.id,
      slug: event.slug,
      title: t(event.title, locale),
      description: t(event.description, locale),
      confidence: event.confidence,
      kindLabel: kindLabel(event.epistemicLabel, locale),
      isContested: event.epistemicLabel === EpistemicLabel.Disputed,
      edgeWeight: branch.weight,
      sources: resolveSources(event.sources, locale),
      children: (childrenByParent.get(event.id) ?? [])
        .filter((child) => child.direction === branch.direction)
        .map(toView)
        .filter((child): child is CausalNodeView => child !== null),
    };
  };

  const heroImageUrl = resolveHeroImageUrl(
    topic.heroImageUrl,
    topic.heroImageCreditOutlet,
    topic.heroImageCreditUrl,
  );

  const roots = childrenByParent.get(focalEventId) ?? [];
  const byDirection = (direction: string): CausalNodeView[] =>
    roots
      .filter((branch) => branch.direction === direction)
      .map(toView)
      .filter((view): view is CausalNodeView => view !== null);

  return {
    slug: topic.slug,
    topicId: topic.id,
    focalEventId,
    topicTitle: t(topic.title, locale),
    lead: t(topic.lead, locale),
    categoryId: category?.id ?? "",
    categoryName: category ? t(category.name, locale) : "",
    categoryColorToken: category?.colorToken ?? "--muted",
    heroImageUrl,
    // 出さない画像に「AI生成画像」と添えても指すものが無い（落ちた行は代替ビジュアルになる）。
    heroImageAiGenerated:
      heroImageUrl !== null && topic.heroImageProvenance === ImageProvenance.AiGenerated,
    publishedAt: topic.publishedAt,
    publishedAtLabel: formatPublishedDate(topic.publishedAt, locale),
    causeRoots: byDirection(EventDirection.Cause),
    futureRoots: byDirection(EventDirection.Future),
    causeCount: branches.filter((b) => b.direction === EventDirection.Cause).length,
    futureCount: branches.filter((b) => b.direction === EventDirection.Future).length,
  };
}

/**
 * slug から因果マップページ用データを取得して解決する。
 *
 * トピック/マップが見つからない、または D1 に到達できない場合は `null`（ページは 404 にする）。
 * @param d1 - Workers の D1 バインディング（`Astro.locals.runtime.env.DB`）。
 * @param slug - トピックの slug。
 * @param locale - 解決するロケール（既定は `en`）。
 * @returns 解決済みの {@link CausalMapView}。無ければ `null`。
 */
export async function loadCausalMapView(
  d1: D1Database,
  slug: string,
  locale: Locale = "en",
): Promise<CausalMapView | null> {
  try {
    const graph = await fetchCausalGraphRows(d1, slug);
    return graph ? buildCausalGraphView(graph, locale) : null;
  } catch {
    return null;
  }
}
