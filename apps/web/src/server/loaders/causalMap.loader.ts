// loader = ページ用にデータを束ねる。ページはこれを呼ぶだけ（D1 は gateway 経由で触る）。
// parentId と position から原因ツリー（上）／未来ツリー（下）を組み立て、i18n をサーバ解決する。
// ビューモデルの型は causalMap.viewModel.ts に分離（ロジックと型定義を混ぜない）。
import type { schema } from "@clarisse/db";
import { EpistemicLabel, NodePosition } from "@clarisse/domain";
import type { I18nText, Locale } from "@clarisse/i18n";
import { t } from "@clarisse/i18n";
import type { D1Database } from "@cloudflare/workers-types";
import { type CausalMapRows, fetchCausalMapRows } from "../gateways/causalMap.gateway";
import type { CausalMapView, CausalNodeView, SourceView } from "./causalMap.viewModel";

/** `p_causal_node.sources` 列 1 要素の形（publish が書いた JSON）。 */
interface SourceJson {
  outlet: string;
  title: string;
  url: string;
  note: I18nText;
}

/**
 * `sources` JSON 列を読者向けの {@link SourceView} 配列へ解決する。
 * @param raw - `p_causal_node.sources`（JSON 文字列 or `null`）。
 * @param locale - 解決するロケール。
 * @returns 解決済みの出典配列。列が空・壊れていれば空配列。
 */
function resolveSources(raw: string | null, locale: Locale): SourceView[] {
  if (!raw) return [];
  try {
    const items = JSON.parse(raw) as SourceJson[];
    return items.map((s) => ({
      outlet: s.outlet,
      title: s.title,
      url: s.url,
      note: t(s.note, locale),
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
function kindLabel(label: string, locale: Locale): string {
  const text = KIND_LABEL[label as EpistemicLabel];
  return text ? t(text, locale) : label;
}

/**
 * gateway が読んだ行から因果マップのビューモデルを組み立てる（純粋・DB 非依存）。
 *
 * 焦点ノード直下の子を position で原因/未来に振り分け、`parentId` で再帰的にツリー化する。
 * 兄弟の順序は gateway が `sort_order` 昇順で読んだ順を維持する。線の太さ用にエッジの `weight`
 * を親子ペアから引く（原因は子→親、未来は親→子のどちら向きでも拾う）。
 * @param rows - {@link CausalMapRows}。
 * @param locale - 解決するロケール。
 * @returns 解決済みの {@link CausalMapView}。
 */
export function buildCausalMapView(rows: CausalMapRows, locale: Locale): CausalMapView {
  const { topic, category, map, nodes, edges } = rows;

  const childrenByParent = new Map<string, schema.PCausalNodeRow[]>();
  for (const node of nodes) {
    if (node.parentId === null) continue;
    const list = childrenByParent.get(node.parentId) ?? [];
    list.push(node);
    childrenByParent.set(node.parentId, list);
  }

  const weightByPair = new Map<string, number>();
  for (const edge of edges) {
    weightByPair.set(`${edge.fromNodeId}|${edge.toNodeId}`, edge.weight);
  }
  const weightBetween = (parentId: string, childId: string): number | null =>
    weightByPair.get(`${childId}|${parentId}`) ??
    weightByPair.get(`${parentId}|${childId}`) ??
    null;

  const toView = (node: schema.PCausalNodeRow, parentId: string): CausalNodeView => ({
    id: node.id,
    title: t(node.title, locale),
    description: t(node.description, locale),
    confidence: node.confidence,
    kindLabel: kindLabel(node.epistemicLabel, locale),
    isContested: node.epistemicLabel === EpistemicLabel.Disputed,
    edgeWeight: weightBetween(parentId, node.id),
    sources: resolveSources(node.sources, locale),
    children: (childrenByParent.get(node.id) ?? []).map((child) => toView(child, node.id)),
  });

  const focalId = map.focalNodeId;
  const focalChildren = childrenByParent.get(focalId) ?? [];
  const causeRoots = focalChildren
    .filter((n) => n.position === NodePosition.Cause)
    .map((n) => toView(n, focalId));
  const futureRoots = focalChildren
    .filter((n) => n.position === NodePosition.Future)
    .map((n) => toView(n, focalId));

  return {
    slug: topic.slug,
    topicId: topic.id,
    topicTitle: t(topic.title, locale),
    lead: t(topic.lead, locale),
    categoryName: category ? t(category.name, locale) : "",
    categoryColorToken: category?.colorToken ?? "--muted",
    causeRoots,
    futureRoots,
    causeCount: nodes.filter((n) => n.position === NodePosition.Cause).length,
    futureCount: nodes.filter((n) => n.position === NodePosition.Future).length,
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
    const rows = await fetchCausalMapRows(d1, slug);
    return rows ? buildCausalMapView(rows, locale) : null;
  } catch {
    return null;
  }
}
