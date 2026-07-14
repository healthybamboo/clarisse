import type { Article, Mapper } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { PArticleInsert } from "../schema/d1";

/**
 * ドメイン {@link Article} → D1 挿入行（T = `p_article` 挿入行）。
 *
 * `status` は投影しない（D1 は公開済みのみ）。`ClarisseStanceSummary` を
 * `stance_label`/`stance_summary` に平坦化する。Article は FK（topic/outlet/category）を自身で
 * 保持するため単一 {@link Mapper}（親 ID の外部注入は不要）。
 */
export class ArticleInsertMapper implements Mapper<Article, PArticleInsert> {
  /**
   * ドメイン {@link Article} を `p_article` 挿入行へ写す。
   * @param article - 変換元の {@link Article}。
   * @returns `p_article` の挿入行。
   */
  map(article: Article): PArticleInsert {
    return {
      id: article.id,
      topicId: article.topicId,
      mediaOutletId: article.outletId,
      categoryId: article.categoryId,
      title: packI18n(article.title),
      bodyHtml: packI18n(article.body),
      sourceUrl: article.sourceUrl,
      stanceLabel: article.stance.label,
      stanceSummary: packI18n(article.stance.summary),
      publishedAt: article.publishedAt,
    };
  }
}

/** 共有インスタンス。 */
export const articleInsertMapper = new ArticleInsertMapper();
