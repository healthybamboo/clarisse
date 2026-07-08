import type { DualMapper, NewAuthoredIssue } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { NewIssueRow } from "../schema.ts";

/**
 * ({@link NewAuthoredIssue}, 採番 id) → MariaDB の挿入行（T = NewIssueRow）。
 *
 * 2 ソース（入力＋id）→ 1 行なので {@link DualMapper}。時刻列は DB 既定値に任せる。
 */
@injectable()
export class NewIssueRowMapper implements DualMapper<NewAuthoredIssue, string, NewIssueRow> {
  /**
   * 新規入力と採番 id から MariaDB 挿入行を作る。
   * @param input - 検証済みの新規入力。
   * @param id - リポジトリが採番した id（UUID）。
   * @returns MariaDB `issues` の挿入行。
   */
  map(input: NewAuthoredIssue, id: string): NewIssueRow {
    return {
      id,
      slug: input.slug,
      category: input.category,
      titleEn: input.titleEn,
      titleJa: input.titleJa,
      summaryEn: input.summaryEn,
      summaryJa: input.summaryJa,
    };
  }
}
