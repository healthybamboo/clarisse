import {
  CausalNode,
  Confidence,
  type EpistemicLabel,
  type Mapper,
  type NodePosition,
  Source,
} from "@clarisse/domain";
import { type I18nText, parseI18n } from "@clarisse/i18n";
import type { PCausalNodeRow } from "../schema/d1";

/** `sources` JSON 列 1 要素の形（{@link Source} と対応）。 */
interface SourceJson {
  outlet: string;
  title: string;
  url: string;
  note: I18nText;
}

/**
 * D1 行 → ドメイン {@link CausalNode}（T = CausalNode）。
 *
 * `position`/`epistemic_label` は publish で書かれた信頼できる値として {@link NodePosition}/
 * {@link EpistemicLabel} に復元する。`confidence` は {@link Confidence} VO に包む。永続化専用の
 * `causal_map_id` はドメインには持たせない（親 FK は挿入時にのみ使う）。
 */
export class CausalNodeMapper implements Mapper<PCausalNodeRow, CausalNode> {
  /**
   * `p_causal_node` 行をドメイン {@link CausalNode} へ写す。
   * @param row - `p_causal_node` の行。
   * @returns 復元した {@link CausalNode}。
   */
  map(row: PCausalNodeRow): CausalNode {
    return new CausalNode({
      id: row.id,
      position: row.position as NodePosition,
      title: parseI18n(row.title) ?? { en: "", ja: "" },
      description: parseI18n(row.description) ?? { en: "", ja: "" },
      confidence: new Confidence(row.confidence),
      label: row.epistemicLabel as EpistemicLabel,
      parentId: row.parentId,
      order: row.sortOrder,
      sources: this.parseSources(row.sources),
    });
  }

  /**
   * `sources` JSON 列をドメイン {@link Source} の配列へ展開する。
   * @param raw - `sources` 列（JSON 文字列 or `null`）。
   * @returns 出典の配列。列が空・`null` なら空配列。
   */
  private parseSources(raw: string | null): Source[] {
    if (!raw) return [];
    const items = JSON.parse(raw) as SourceJson[];
    return items.map(
      (s) => new Source({ outlet: s.outlet, title: s.title, url: s.url, note: s.note }),
    );
  }
}
