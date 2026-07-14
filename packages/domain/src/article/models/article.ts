import type { I18nText } from "@clarisse/i18n";
import { EntityBase } from "../../kernel";
import type { PublishStatus } from "../../valueObject";
import type { ClarisseStanceSummary } from "./clarisseStanceSummary";

/**
 * 個別ソースの記事。
 *
 * トピックと媒体を ID で参照する独立集約。本文は原典そのものではなく要約/引用抜粋に留め、
 * 原典（{@link sourceUrl}）へ誘導する（著作権配慮）。
 */
export class Article extends EntityBase {
  /** 属する {@link Issue}（Topic）の ID（参照）。 */
  readonly topicId: string;
  /** 媒体（{@link Outlet}）の ID（参照）。 */
  readonly outletId: string;
  /** 分類する {@link Category} の ID（参照）。 */
  readonly categoryId: string;
  /** 見出し（{@link I18nText}）。 */
  readonly title: I18nText;
  /** 本文（要約/引用抜粋。{@link I18nText}）。 */
  readonly body: I18nText;
  /** 原典 URL。 */
  readonly sourceUrl: string;
  /** 原典の公開時刻（ISO 8601 UTC）。不明なら `null`。 */
  readonly publishedAt: string | null;
  /** 公開状態（{@link PublishStatus}）。 */
  readonly status: PublishStatus;
  /** Clarisse による立場要約（{@link ClarisseStanceSummary}）。 */
  readonly stance: ClarisseStanceSummary;

  /**
   * @param params - 生成パラメータ。
   * @param params.id - 一意な ID（UUID 文字列）。
   * @param params.topicId - 属する Topic の ID。
   * @param params.outletId - 媒体の ID。
   * @param params.categoryId - 分類する Category の ID。
   * @param params.title - 見出し（{@link I18nText}）。
   * @param params.body - 本文（要約/引用抜粋）。
   * @param params.sourceUrl - 原典 URL。
   * @param params.publishedAt - 原典の公開時刻（ISO 8601 UTC）。不明なら `null`。
   * @param params.status - 公開状態（{@link PublishStatus}）。
   * @param params.stance - Clarisse による立場要約（{@link ClarisseStanceSummary}）。
   */
  constructor(params: {
    id: string;
    topicId: string;
    outletId: string;
    categoryId: string;
    title: I18nText;
    body: I18nText;
    sourceUrl: string;
    publishedAt: string | null;
    status: PublishStatus;
    stance: ClarisseStanceSummary;
  }) {
    super(params.id);
    this.topicId = params.topicId;
    this.outletId = params.outletId;
    this.categoryId = params.categoryId;
    this.title = params.title;
    this.body = params.body;
    this.sourceUrl = params.sourceUrl;
    this.publishedAt = params.publishedAt;
    this.status = params.status;
    this.stance = params.stance;
  }

  /**
   * 立場要約の妥当性（再帰）と、見出し(EN)/原典 URL/媒体参照の非空を判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return (
      this.stance.isValid() &&
      this.title.en.length > 0 &&
      this.sourceUrl.length > 0 &&
      this.outletId.length > 0
    );
  }
}
