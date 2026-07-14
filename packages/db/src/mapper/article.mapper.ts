import {
  Article,
  ClarisseStanceSummary,
  type Mapper,
  PublishStatus,
  type StanceBucket,
} from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import type { PArticleRow } from "../schema/d1";

const EMPTY = { en: "", ja: "" };

/**
 * D1 行 → ドメイン {@link Article}（T = Article）。
 *
 * D1 には公開済みの行だけが写るため `status` は {@link PublishStatus.Published} 固定。
 * `stance_label`/`stance_summary` を {@link ClarisseStanceSummary} に組み立てる。
 * `title`/`body_html`/`stance_summary` は i18n JSON。
 */
export class ArticleMapper implements Mapper<PArticleRow, Article> {
  /**
   * `p_article` 行をドメイン {@link Article} へ写す。
   * @param row - `p_article` の行。
   * @returns 復元した {@link Article}。
   */
  map(row: PArticleRow): Article {
    return new Article({
      id: row.id,
      topicId: row.topicId,
      outletId: row.mediaOutletId,
      categoryId: row.categoryId,
      title: parseI18n(row.title) ?? EMPTY,
      body: parseI18n(row.bodyHtml) ?? EMPTY,
      sourceUrl: row.sourceUrl,
      publishedAt: row.publishedAt,
      status: PublishStatus.Published,
      stance: new ClarisseStanceSummary({
        label: row.stanceLabel as StanceBucket,
        summary: parseI18n(row.stanceSummary) ?? EMPTY,
      }),
    });
  }
}

/** 共有インスタンス。 */
export const articleMapper = new ArticleMapper();
