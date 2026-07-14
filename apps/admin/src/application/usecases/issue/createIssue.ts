import type { Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";
import type { NewIssueCommand } from "./newIssueCommand.ts";

/**
 * Issue を新規作成するユースケース。
 *
 * interface 層で検証済みのコマンドを受け取り、ドメイン {@link Issue} へ写す → 不変条件を検証 →
 * 既存 ID が無いことを確認して保存する（生入力の parse は interface の責務で、ここでは行わない）。
 */
@injectable()
export class CreateIssue {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly mapper: IssueInputMapper,
  ) {}

  /**
   * 検証済みコマンドを保存して、作成した Issue を返す。
   * @param command - interface 層で検証済みの {@link NewIssueCommand}。
   * @returns 作成した {@link Issue}。
   * @throws {IssueValidationError} ドメイン不変条件を満たさない場合。
   * @throws {Error} 同じ ID の Issue が既に存在する場合。
   */
  async execute(command: NewIssueCommand): Promise<Issue> {
    const issue = this.mapper.map(command);
    if (!issue.isValid()) {
      throw new IssueValidationError(issue);
    }
    if (await this.repository.findById(issue.id)) {
      throw new Error(`issue already exists: ${issue.id}`);
    }
    await this.repository.save(issue);
    return issue;
  }
}
