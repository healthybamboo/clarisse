import type { I18nText } from "@clarisse/i18n";
import { ValueObjectBase } from "../../kernel";
import type { StanceBucket } from "../../opinionMap";

/**
 * Clarisse による、その記事の立場の要約。
 *
 * ID を持たない値オブジェクト。関連する意見マップの軸と整合するバケットで、記事がどの立場かを
 * 一言で示す。
 */
export class ClarisseStanceSummary extends ValueObjectBase {
  /** 立場のバケット（{@link StanceBucket}）。 */
  readonly label: StanceBucket;
  /** 立場の要約（{@link I18nText}）。 */
  readonly summary: I18nText;

  /**
   * @param params - 生成パラメータ。
   * @param params.label - 立場のバケット（{@link StanceBucket}）。
   * @param params.summary - 立場の要約（{@link I18nText}）。
   */
  constructor(params: { label: StanceBucket; summary: I18nText }) {
    super();
    this.label = params.label;
    this.summary = params.summary;
  }

  /**
   * 要約（EN）が非空かを判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return this.summary.en.length > 0;
  }
}
