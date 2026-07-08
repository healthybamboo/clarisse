import type { AuthoredIssue, Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { IssueRow } from "../schema.ts";

/**
 * MariaDB `issues` 行 → ドメイン {@link AuthoredIssue}（T = AuthoredIssue）。
 *
 * Drizzle スキーマが camelCase プロパティを返すため写像は素直。時刻は文字列のまま渡す。
 */
@injectable()
export class AuthoredIssueMapper implements Mapper<IssueRow, AuthoredIssue> {
  /**
   * MariaDB の行をドメインの {@link AuthoredIssue} へ写す。
   * @param row - MariaDB `issues` の 1 行。
   * @returns ドメインの {@link AuthoredIssue}。
   */
  map(row: IssueRow): AuthoredIssue {
    return {
      id: row.id,
      slug: row.slug,
      category: row.category,
      titleEn: row.titleEn,
      titleJa: row.titleJa,
      summaryEn: row.summaryEn,
      summaryJa: row.summaryJa,
      publishedAt: row.publishedAt,
      updatedAt: row.updatedAt,
      createdAt: row.createdAt,
    };
  }
}
