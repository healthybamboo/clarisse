import type { Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { countDraftIssues } from "./draftIssueCount.ts";
import type { IssueFilterCommand } from "./issueFilterCommand.ts";

/**
 * 絞り込み結果。
 * @property issues - 条件に一致した {@link Issue}。更新の新しい順に並ぶ。
 * @property total - 絞り込み前の総件数（「n / m 件」表示に使う）。
 * @property draftTotal - 絞り込み**前**の下書き件数（サイドバーのバッジ用）。ここで一緒に返すのは、
 *   全件はすでにこの中に載っていて、バッジのためだけに全件をもう一度読みたくないため。
 */
export interface IssueSearchResult {
  issues: Issue[];
  total: number;
  draftTotal: number;
}

/**
 * 条件に合う Issue を検索するユースケース。
 *
 * admin は LAN 内の単独運用でイシュー数も限られるため、リポジトリから全件を取って
 * メモリ上で絞り込む（SQL の WHERE を増やすより、条件の追加が安く済む）。
 */
@injectable()
export class SearchIssues {
  constructor(@inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository) {}

  /**
   * 条件に合う Issue と絞り込み前の総件数を返す。
   * @param filter - 検証済みの絞り込み条件（{@link IssueFilterCommand}）。
   * @returns 一致した Issue と、絞り込み前の総件数・下書き件数（{@link IssueSearchResult}）。
   *   一致が無ければ `issues` は空配列。
   */
  async execute(filter: IssueFilterCommand): Promise<IssueSearchResult> {
    const all = await this.repository.findAll();
    const keyword = filter.keyword?.toLowerCase() ?? null;

    const issues = all
      .filter((issue) => filter.categoryId === null || issue.categoryId === filter.categoryId)
      .filter((issue) => filter.status === null || issue.status === filter.status)
      .filter((issue) => keyword === null || this.matchesKeyword(issue, keyword))
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));

    return { issues, total: all.length, draftTotal: countDraftIssues(all) };
  }

  /**
   * 見出し（EN/JA）と slug のいずれかがキーワードを含むか判定する。
   * @param issue - 判定対象。
   * @param keyword - 小文字化済みのキーワード。
   * @returns 含むなら `true`。
   */
  private matchesKeyword(issue: Issue, keyword: string): boolean {
    return [issue.title.en, issue.title.ja, issue.slug.value].some((value) =>
      value.toLowerCase().includes(keyword),
    );
  }
}
