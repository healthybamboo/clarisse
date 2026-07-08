import { assertValidNewIssue, type IssueRepository, type NewAuthoredIssue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { Tokens } from "../../../di/tokens.ts";

/**
 * 新規イシューを編集元に作成するユースケース。
 */
@injectable()
export class CreateIssue {
  constructor(@inject(Tokens.issueRepository) private readonly repo: IssueRepository) {}

  /**
   * 入力を検証してから永続化する。
   * @param input - フォーム入力（境界で zod 検証済みの想定）。
   * @returns 採番された id（UUID）。
   * @throws {IssueValidationError} ドメイン不変条件に反する場合。
   */
  async execute(input: NewAuthoredIssue): Promise<string> {
    assertValidNewIssue(input);
    return this.repo.create(input);
  }
}
