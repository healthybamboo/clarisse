import type { Issue, Mapper } from "@clarisse/domain";
import { packI18n } from "@clarisse/i18n";
import type { IssueInsert } from "../rowTypes";

/**
 * ドメイン {@link Issue} → D1 の INSERT 値（T = IssueInsert）。
 */
export class IssueInsertMapper implements Mapper<Issue, IssueInsert> {
  /**
   * ドメインの {@link Issue} を D1 の INSERT 値へ写す。
   * @param issue - 保存するドメイン Issue（時刻は ISO 8601 UTC）。
   * @returns i18n を JSON 文字列へ畳み bool を 0|1 にした INSERT 値。
   */
  map(issue: Issue): IssueInsert {
    return {
      id: issue.id,
      slug: issue.slug,
      categoryId: issue.categoryId,
      title: packI18n(issue.title),
      summary: issue.summary ? packI18n(issue.summary) : null,
      heroUrl: issue.heroUrl ?? null,
      isBreaking: issue.isBreaking ? 1 : 0,
      publishedAt: issue.publishedAt,
      updatedAt: issue.updatedAt,
    };
  }
}

/**
 * ステートレスな共有インスタンス。
 */
export const issueInsertMapper = new IssueInsertMapper();
