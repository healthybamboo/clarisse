import type { I18nText } from "@clarisse/i18n";
import { EntityBase } from "../../kernel";
import type { Confidence } from "./confidence";
import { EpistemicLabel } from "./epistemicLabel";
import { NodePosition } from "./nodePosition";
import type { Source } from "./source";

/**
 * 因果マップ上の 1 ノード（原因 / 注目 / 未来 のいずれかの点）。
 *
 * 焦点ノードは専用 ID を持たず「`position = FOCAL` のノード」として表す（マップ内で
 * ちょうど 1 つ。{@link CausalMap} が担保）。親子も自己関連（{@link parentId}）で表現し、
 * 外部キー列は持たない。
 */
export class CausalNode extends EntityBase {
  /** ノードの位置づけ（{@link NodePosition}）。 */
  readonly position: NodePosition;
  /** 見出し（{@link I18nText}）。 */
  readonly title: I18nText;
  /** 説明（{@link I18nText}）。 */
  readonly description: I18nText;
  /** 確信度（{@link Confidence}。0–100%）。 */
  readonly confidence: Confidence;
  /** 認識ラベル（{@link EpistemicLabel}）。 */
  readonly label: EpistemicLabel;
  /** 親ノードの ID。ルートなら `null`。 */
  readonly parentId: string | null;
  /** 兄弟間の表示順（昇順）。 */
  readonly order: number;
  /** この節の主張を裏づける出典（{@link Source}）。無ければ空配列。 */
  readonly sources: readonly Source[];

  /**
   * @param params - 生成パラメータ。
   * @param params.id - 一意な ID（UUID 文字列）。
   * @param params.position - ノードの位置づけ（{@link NodePosition}）。
   * @param params.title - 見出し（{@link I18nText}）。
   * @param params.description - 説明（{@link I18nText}）。
   * @param params.confidence - 確信度（{@link Confidence}）。
   * @param params.label - 認識ラベル（{@link EpistemicLabel}）。
   * @param params.parentId - 親ノードの ID。ルートなら `null`。
   * @param params.order - 兄弟間の表示順。
   * @param params.sources - 出典（{@link Source}）。省略時は空配列。
   */
  constructor(params: {
    id: string;
    position: NodePosition;
    title: I18nText;
    description: I18nText;
    confidence: Confidence;
    label: EpistemicLabel;
    parentId: string | null;
    order: number;
    sources?: readonly Source[];
  }) {
    super(params.id);
    this.position = params.position;
    this.title = params.title;
    this.description = params.description;
    this.confidence = params.confidence;
    this.label = params.label;
    this.parentId = params.parentId;
    this.order = params.order;
    this.sources = params.sources ?? [];
  }

  /**
   * 確信度の妥当性（再帰）と、位置づけ/ラベルが既知の値・見出し(EN)の非空・
   * 各出典（{@link Source}）の妥当性を判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return (
      this.confidence.isValid() &&
      Object.values(NodePosition).includes(this.position) &&
      Object.values(EpistemicLabel).includes(this.label) &&
      this.title.en.length > 0 &&
      this.sources.every((s) => s.isValid())
    );
  }
}
