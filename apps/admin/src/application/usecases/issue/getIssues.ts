import type { Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";

/**
 * すべての Issue を取得するユースケース（一覧表示用）。
 */
@injectable()
export class GetIssues {
  constructor(@inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository) {}

  /**
   * すべての Issue を取得する。
   * @returns Issue の配列（内包する因果マップごと）。
   */
  async execute(): Promise<Issue[]> {
    return this.issues.findAll();
  }
}
