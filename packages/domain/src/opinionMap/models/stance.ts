import type { I18nText } from "@clarisse/i18n";
import { EntityBase } from "../../kernel";
import type { PositionValue } from "./positionValue";
import { deriveBucket, type StanceBucket } from "./stanceBucket";

/**
 * ある媒体の意見軸上の立場（位置と要約）。
 *
 * 媒体（Outlet）と、任意で出典記事（Article）を ID で参照する。{@link bucket} は
 * {@link positionValue} から導出した値と整合していなければならない（`isValid` が担保）。
 */
export class Stance extends EntityBase {
  /** 立場を取る {@link Outlet} の ID（参照）。 */
  readonly outletId: string;
  /** 出典記事の ID。無ければ `null`。 */
  readonly articleId: string | null;
  /** 意見軸上の位置（{@link PositionValue}。-1.0〜+1.0）。 */
  readonly positionValue: PositionValue;
  /** 表示バケット（{@link StanceBucket}。{@link positionValue} から導出）。 */
  readonly bucket: StanceBucket;
  /** 一言要約（{@link I18nText}）。 */
  readonly oneLine: I18nText;
  /** 原典 URL。 */
  readonly sourceUrl: string;

  /**
   * @param params - 生成パラメータ。
   * @param params.id - 一意な ID（UUID 文字列）。
   * @param params.outletId - 立場を取る {@link Outlet} の ID。
   * @param params.articleId - 出典記事の ID。無ければ `null`。
   * @param params.positionValue - 意見軸上の位置（{@link PositionValue}）。
   * @param params.bucket - 表示バケット（{@link StanceBucket}）。
   * @param params.oneLine - 一言要約（{@link I18nText}）。
   * @param params.sourceUrl - 原典 URL。
   */
  constructor(params: {
    id: string;
    outletId: string;
    articleId: string | null;
    positionValue: PositionValue;
    bucket: StanceBucket;
    oneLine: I18nText;
    sourceUrl: string;
  }) {
    super(params.id);
    this.outletId = params.outletId;
    this.articleId = params.articleId;
    this.positionValue = params.positionValue;
    this.bucket = params.bucket;
    this.oneLine = params.oneLine;
    this.sourceUrl = params.sourceUrl;
  }

  /**
   * 位置の妥当性（再帰）と、bucket が位置からの導出と整合・媒体参照/原典 URL の非空を判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return (
      this.positionValue.isValid() &&
      this.bucket === deriveBucket(this.positionValue) &&
      this.outletId.length > 0 &&
      this.sourceUrl.length > 0
    );
  }
}
