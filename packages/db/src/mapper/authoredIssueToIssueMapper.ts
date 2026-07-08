import type { AuthoredIssue, Issue, Mapper } from "@clarisse/domain";

/**
 * admin の {@link AuthoredIssue} → 配信ドメイン {@link Issue}（T = Issue）。
 *
 * i18n 列（*En / *Ja）を `I18nText` に畳み、時刻を ISO 8601 UTC へ寄せる。
 */
export class AuthoredIssueToIssueMapper implements Mapper<AuthoredIssue, Issue> {
  /**
   * authored issue を配信ドメインの {@link Issue} へ写す。
   * @param it - admin の {@link AuthoredIssue}。
   * @returns 配信用の {@link Issue}。
   */
  map(it: AuthoredIssue): Issue {
    return {
      id: it.id,
      slug: it.slug,
      categoryId: `cat-${it.category}`,
      title: { en: it.titleEn, ja: it.titleJa },
      summary:
        it.summaryEn || it.summaryJa ? { en: it.summaryEn ?? "", ja: it.summaryJa ?? "" } : null,
      heroUrl: null,
      isBreaking: false,
      publishedAt: this.toIso(it.publishedAt),
      updatedAt: this.toIso(it.updatedAt),
    };
  }

  /**
   * MariaDB の "YYYY-MM-DD HH:MM:SS" を ISO 8601 UTC 表記へ寄せる（この Mapper 専用）。
   * @param dt - MariaDB の日時文字列。
   * @returns ISO 8601（UTC）表記の文字列。
   */
  private toIso(dt: string): string {
    return dt.includes("T") ? dt : `${dt.replace(" ", "T")}Z`;
  }
}

/**
 * ステートレスな共有インスタンス。
 */
export const authoredIssueToIssueMapper = new AuthoredIssueToIssueMapper();
