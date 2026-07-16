import type { Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";

/**
 * ID で 1 件の Issue を取得するユースケース（編集画面のプリフィル用）。
 */
@injectable()
export class GetIssue {
  constructor(@inject(TOKENS.ISSUE_REPOSITORY) private readonly issues: IssueRepository) {}

  /**
   * ID で Issue を取得する。
   * @param id - 取得する Issue の ID。
   * @returns 該当する {@link Issue}。存在しなければ `null`。
   */
  async execute(id: string): Promise<Issue | null> {
    return this.issues.findById(id);
  }
}
