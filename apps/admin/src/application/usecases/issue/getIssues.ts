import type { AuthoredIssue, IssueRepository } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { Tokens } from "../../../di/tokens.ts";

/**
 * 全 authored issue を新しい順に取得するユースケース。
 */
@injectable()
export class GetIssues {
  constructor(@inject(Tokens.issueRepository) private readonly repo: IssueRepository) {}

  /**
   * 全 authored issue を新しい順に取得する。
   * @returns 新しい順の {@link AuthoredIssue} 一覧。
   */
  execute(): Promise<AuthoredIssue[]> {
    return this.repo.list();
  }
}
