import { PublishStatus } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { CategoryRepository } from "../../ports/categoryRepository.ts";
import type { IssuePublisher } from "../../ports/issuePublisher.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import { PublishClosureError } from "./publishClosureError.ts";

/**
 * Issue を配信キャッシュ(D1) へ公開するユースケース。
 *
 * 編集元から Issue を読み、ドメイン不変条件と**公開の閉包**（参照する Category が公開済み）を検証してから
 * 写像する。写像は冪等（同じ状態を二度公開しても同結果）。公開状態への遷移自体は事前に UpdateIssue で
 * 行う想定（本ユースケースは公開済み Issue の D1 反映を担う）。意見マップ/記事の投影は後続（MVP 対象外）。
 */
@injectable()
export class PublishIssues {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository,
    @inject(TOKENS.CATEGORY_REPOSITORY) private readonly categories: CategoryRepository,
    @inject(TOKENS.ISSUE_PUBLISHER) private readonly publisher: IssuePublisher,
  ) {}

  /**
   * Issue を D1 へ公開する。
   * @param issueId - 公開する Issue の ID。
   * @throws {Error} Issue が存在しない、または公開状態でない場合。
   * @throws {IssueValidationError} ドメイン不変条件を満たさない場合。
   * @throws {PublishClosureError} 参照する Category が未公開（閉包違反）の場合。
   */
  async execute(issueId: string): Promise<void> {
    const issue = await this.issues.findById(issueId);
    if (!issue) {
      throw new Error(`issue not found: ${issueId}`);
    }
    if (issue.status !== PublishStatus.Published) {
      throw new Error(`issue is not published (set status first): ${issueId}`);
    }
    if (!issue.isValid()) {
      throw new IssueValidationError(issue);
    }

    const category = await this.categories.findById(issue.categoryId);
    if (!category) {
      throw new PublishClosureError([`referenced category not found: ${issue.categoryId}`]);
    }
    if (category.status !== PublishStatus.Published) {
      throw new PublishClosureError([`referenced category is not published: ${category.id}`]);
    }

    await this.publisher.publish(issue, category);
  }
}
