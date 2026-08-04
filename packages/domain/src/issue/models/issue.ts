import type { I18nText } from "@clarisse/i18n";
import { EntityBase } from "../../kernel";
import type { ImageProvenance, PublishStatus, Slug } from "../../valueObject";
import type { CausalMap } from "./causalMap";
import type { ImageCredit } from "./imageCredit";

/**
 * トピック（注目のニュース）を表す集約ルート。設計資料の Topic に対応する。
 *
 * {@link CausalMap} を 1:1 で内包（コンポジション：一体で生死する）。OpinionMap / Article は
 * 独立した公開ライフサイクルを持つ別集約で、ここでは保持せず子側が `topicId` で参照する。
 * Category は共有マスタなので ID（{@link categoryId}）で参照する。
 */
export class Issue extends EntityBase {
  /** URL 用の一意な {@link Slug}。 */
  readonly slug: Slug;
  /** 分類する {@link Category} の ID（参照）。 */
  readonly categoryId: string;
  /**
   * 地図の中心に据える {@link Event} の ID（参照）。
   *
   * 事象グラフへの反転（design/EVENT_GRAPH.md）で導入した「いま注目している点」。旧構造から移行中の
   * あいだは `null` を許す（内包する {@link CausalMap} が消えた時点で必須化する）。
   */
  readonly focalEventId: string | null;
  /** 見出し（{@link I18nText}）。 */
  readonly title: I18nText;
  /** リード文（{@link I18nText}）。 */
  readonly lead: I18nText;
  /** 公開状態（{@link PublishStatus}）。 */
  readonly status: PublishStatus;
  /** 公開時刻（ISO 8601 UTC）。未公開なら `null`。 */
  readonly publishedAt: string | null;
  /** ヒーロー画像の公開 URL（Cloudflare R2）。未設定なら `null`。 */
  readonly heroImageUrl: string | null;
  /**
   * ヒーロー画像の出所（{@link ImageCredit}）。自前で入稿した画像なら `null`。
   *
   * 生成時に各媒体の報道記事から借りた画像には**必ず**入る（誰の画像かを示さずに載せないため）。
   */
  readonly heroImageCredit: ImageCredit | null;
  /**
   * ヒーロー画像の出所種別（{@link ImageProvenance}）。
   *
   * **読者への表示義務が出所で変わる**ので、URL と一緒に持って配信まで運ぶ。とくに AI 生成画像は
   * 報道で使う以上その旨を明示する必要があり、admin の中だけに留めてよい情報ではない。
   *
   * 画像が無い場合と、各媒体から借りた画像の場合は `null`（借用画像の出所は誰の画像かを示す
   * {@link heroImageCredit} が持つ。この列挙は借用を表す値を持たない）。
   */
  readonly heroImageProvenance: ImageProvenance | null;
  /** 内包する因果マップ（{@link CausalMap}）。 */
  readonly causalMap: CausalMap;

  /**
   * @param params - 生成パラメータ。
   * @param params.id - 一意な ID（UUID 文字列）。
   * @param params.slug - URL 用の {@link Slug}。
   * @param params.categoryId - 分類する {@link Category} の ID。
   * @param params.focalEventId - 中心に据える {@link Event} の ID。移行中は `null` 可。
   * @param params.title - 見出し（{@link I18nText}）。
   * @param params.lead - リード文（{@link I18nText}）。
   * @param params.status - 公開状態（{@link PublishStatus}）。
   * @param params.publishedAt - 公開時刻（ISO 8601 UTC）。未公開なら `null`。
   * @param params.heroImageUrl - ヒーロー画像の公開 URL。未設定なら `null`。
   * @param params.heroImageCredit - ヒーロー画像の出所。自前入稿なら `null`（既定）。
   * @param params.heroImageProvenance - ヒーロー画像の出所種別（{@link ImageProvenance}）。
   *   画像が無いなら `null`（既定）。
   * @param params.causalMap - 内包する因果マップ（{@link CausalMap}）。
   */
  constructor(params: {
    id: string;
    slug: Slug;
    categoryId: string;
    focalEventId?: string | null;
    title: I18nText;
    lead: I18nText;
    status: PublishStatus;
    publishedAt: string | null;
    heroImageUrl: string | null;
    heroImageCredit?: ImageCredit | null;
    heroImageProvenance?: ImageProvenance | null;
    causalMap: CausalMap;
  }) {
    super(params.id);
    this.slug = params.slug;
    this.categoryId = params.categoryId;
    this.focalEventId = params.focalEventId ?? null;
    this.title = params.title;
    this.lead = params.lead;
    this.status = params.status;
    this.publishedAt = params.publishedAt;
    this.heroImageUrl = params.heroImageUrl;
    this.heroImageCredit = params.heroImageCredit ?? null;
    this.heroImageProvenance = params.heroImageProvenance ?? null;
    this.causalMap = params.causalMap;
  }

  /**
   * slug と内包する因果マップの妥当性（再帰）・見出し(EN)/カテゴリ参照の非空を判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return (
      this.slug.isValid() &&
      this.causalMap.isValid() &&
      this.title.en.length > 0 &&
      this.categoryId.length > 0 &&
      // 画像を借りているなら出所も妥当でなければならない（誰の画像か示せないまま載せない）。
      (this.heroImageCredit === null || this.heroImageCredit.isValid())
    );
  }
}
