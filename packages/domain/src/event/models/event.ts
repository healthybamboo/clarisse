import type { I18nText } from "@clarisse/i18n";
import type { Confidence } from "../../issue/models/confidence";
import { EpistemicLabel } from "../../issue/models/epistemicLabel";
import type { Source } from "../../issue/models/source";
import { EntityBase } from "../../kernel";
import type { PublishStatus, Slug } from "../../valueObject";

/**
 * 因果グラフの節（できごと・要因・予測）。集約ルート。
 *
 * **どのトピックにも属さない。** 複数の {@link Issue} が同じ事象を焦点にできるし、ある地図で
 * 未来だった事象を別の地図で中心に据えることもできる。「原因か未来か」は事象の属性ではなく
 * 中心からの向き（{@link EventDirection}）なので、ここでは持たない。
 */
export class Event extends EntityBase {
  /** URL 用の一意な {@link Slug}（事象ページの入口）。 */
  readonly slug: Slug;
  /** 見出し（{@link I18nText}）。 */
  readonly title: I18nText;
  /** 説明（{@link I18nText}）。 */
  readonly description: I18nText;
  /** 確信度（{@link Confidence}。0–100%）。 */
  readonly confidence: Confidence;
  /** 認識ラベル（{@link EpistemicLabel}）。 */
  readonly label: EpistemicLabel;
  /** この事象の主張を裏づける出典（{@link Source}）。無ければ空配列。 */
  readonly sources: readonly Source[];
  /** 公開状態（{@link PublishStatus}）。 */
  readonly status: PublishStatus;
  /** 起きた時刻（ISO 8601 UTC）。まだ起きていない（予測）なら `null`。 */
  readonly occurredAt: string | null;

  /**
   * @param params - 生成パラメータ。
   * @param params.id - 一意な ID（UUID 文字列）。
   * @param params.slug - URL 用の {@link Slug}。
   * @param params.title - 見出し（{@link I18nText}）。
   * @param params.description - 説明（{@link I18nText}）。
   * @param params.confidence - 確信度（{@link Confidence}）。
   * @param params.label - 認識ラベル（{@link EpistemicLabel}）。
   * @param params.status - 公開状態（{@link PublishStatus}）。
   * @param params.occurredAt - 起きた時刻（ISO 8601 UTC）。未発生なら `null`。
   * @param params.sources - 出典（{@link Source}）。省略時は空配列。
   */
  constructor(params: {
    id: string;
    slug: Slug;
    title: I18nText;
    description: I18nText;
    confidence: Confidence;
    label: EpistemicLabel;
    status: PublishStatus;
    occurredAt: string | null;
    sources?: readonly Source[];
  }) {
    super(params.id);
    this.slug = params.slug;
    this.title = params.title;
    this.description = params.description;
    this.confidence = params.confidence;
    this.label = params.label;
    this.status = params.status;
    this.occurredAt = params.occurredAt;
    this.sources = params.sources ?? [];
  }

  /**
   * slug・確信度・各出典の妥当性（再帰）と、ラベルが既知の値・見出し(EN)の非空を判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return (
      this.slug.isValid() &&
      this.confidence.isValid() &&
      Object.values(EpistemicLabel).includes(this.label) &&
      this.title.en.length > 0 &&
      this.sources.every((source) => source.isValid())
    );
  }
}
