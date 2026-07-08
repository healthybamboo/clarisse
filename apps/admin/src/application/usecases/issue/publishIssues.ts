import type { IssuePublisher, IssueRepository } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { Tokens } from "../../../di/tokens.ts";

/**
 * 編集元の全 issue を配信先へ publish するユースケース。
 */
@injectable()
export class PublishIssues {
  constructor(
    @inject(Tokens.issueRepository) private readonly repo: IssueRepository,
    @inject(Tokens.issuePublisher) private readonly publisher: IssuePublisher,
  ) {}

  /**
   * 編集元の全 issue を取得して配信先へ publish する。
   * @returns 公開した件数。
   */
  async execute(): Promise<number> {
    const issues = await this.repo.list();
    return this.publisher.publishAll(issues);
  }
}
