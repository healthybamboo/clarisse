import type { Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type {
  GeneratedCausalNode,
  GeneratedIssueDraft,
  GeneratedSource,
} from "../../../application/ports/issueDraftGenerator.ts";
import type { AiIssueDraftPayload } from "../issueDraft.schema.ts";

/** 検証済みペイロードのノード 1 件（`AiIssueDraftPayload` の要素型）。 */
type AiNode = AiIssueDraftPayload["causes"][number];
/** 検証済みペイロードの出典 1 件。 */
type AiSource = AiIssueDraftPayload["focalSources"][number];

/**
 * Claude の検証済み出力 → ポートの下書き（T = GeneratedIssueDraft）。
 *
 * 平坦な i18n フィールドを {@link I18nText} へ畳み、数値を VO の許容範囲へ丸める
 * （structured outputs は数値の範囲制約を持てないため、範囲はここで担保する）。
 */
@injectable()
export class GeneratedIssueDraftMapper implements Mapper<AiIssueDraftPayload, GeneratedIssueDraft> {
  /**
   * 検証済みペイロードを下書きへ写す。
   * @param payload - zod で検証済みの生成結果。
   * @returns ID を持たない下書き（{@link GeneratedIssueDraft}）。
   */
  map(payload: AiIssueDraftPayload): GeneratedIssueDraft {
    return {
      slug: payload.slug,
      title: { en: payload.titleEn, ja: payload.titleJa },
      lead: { en: payload.leadEn, ja: payload.leadJa },
      focal: {
        description: { en: payload.focalDescriptionEn, ja: payload.focalDescriptionJa },
        confidence: this.toConfidence(payload.focalConfidence),
        label: payload.focalLabel,
        sources: this.toSources(payload.focalSources),
      },
      causes: payload.causes.map((node) => this.toNode(node)),
      futures: payload.futures.map((node) => this.toNode(node)),
    };
  }

  /**
   * ノード 1 件（と 1 段の子）を写す。
   * @param node - 検証済みノード。
   * @returns 下書きのノード（{@link GeneratedCausalNode}）。
   */
  private toNode(node: AiNode): GeneratedCausalNode {
    return {
      title: { en: node.titleEn, ja: node.titleJa },
      description: { en: node.descriptionEn, ja: node.descriptionJa },
      confidence: this.toConfidence(node.confidence),
      label: node.label,
      weight: this.toWeight(node.weight),
      sources: this.toSources(node.sources),
      children: (node.children ?? []).map((child) => ({
        title: { en: child.titleEn, ja: child.titleJa },
        description: { en: child.descriptionEn, ja: child.descriptionJa },
        confidence: this.toConfidence(child.confidence),
        label: child.label,
        weight: this.toWeight(child.weight),
        sources: this.toSources(child.sources),
        children: [],
      })),
    };
  }

  /**
   * 平坦な出典フィールド（noteEn/noteJa）を {@link GeneratedSource} へ畳む。
   * @param sources - 検証済みの出典配列。
   * @returns 下書きの出典（{@link GeneratedSource}）配列。
   */
  private toSources(sources: readonly AiSource[]): GeneratedSource[] {
    return sources.map((s) => ({
      outlet: s.outlet,
      title: s.title,
      url: s.url,
      note: { en: s.noteEn, ja: s.noteJa },
    }));
  }

  /**
   * 確からしさを `Confidence` の許容範囲（0–100 の整数）へ丸める。
   * @param value - モデルが返した値。
   * @returns 0–100 の整数。
   */
  private toConfidence(value: number): number {
    return Math.min(100, Math.max(0, Math.round(value)));
  }

  /**
   * 重みを `Weight` の許容範囲（0.0–1.0）へ丸める。
   * @param value - モデルが返した値。
   * @returns 0.0–1.0 の数値（小数第 2 位まで）。
   */
  private toWeight(value: number): number {
    return Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;
  }
}
