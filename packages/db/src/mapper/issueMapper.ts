import type { Issue, Mapper } from "@clarisse/domain";
import { parseI18n } from "@clarisse/i18n";
import type { IssueRow } from "../rowTypes";

/**
 * D1 の issues 行 → ドメイン {@link Issue}（T = Issue）。
 */
export class IssueMapper implements Mapper<IssueRow, Issue> {
  /**
   * D1 の行をドメインの {@link Issue} へ写す。
   * @param row - D1 `issues` の 1 行。
   * @returns i18n を展開し bool を復元した {@link Issue}。
   */
  map(row: IssueRow): Issue {
    return {
      id: row.id,
      slug: row.slug,
      categoryId: row.categoryId,
      title: parseI18n(row.title) ?? { en: "", ja: "" },
      summary: parseI18n(row.summary),
      heroUrl: row.heroUrl,
      isBreaking: row.isBreaking === 1,
      publishedAt: row.publishedAt,
      updatedAt: row.updatedAt,
    };
  }
}

/**
 * ステートレスな共有インスタンス（純粋なので使い回し可）。
 */
export const issueMapper = new IssueMapper();
