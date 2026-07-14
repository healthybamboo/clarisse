import type { Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { type NewIssueInput, NewIssueInput as NewIssueInputSchema } from "./issueInput.schema.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";

/**
 * 既存の Issue を更新するユースケース。
 *
 * 生入力を zod で検証 → ドメイン {@link Issue} へ写す → 不変条件を検証 → 対象が存在することを確認して保存。
 */
@injectable()
export class UpdateIssue {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly mapper: IssueInputMapper,
  ) {}

  /**
   * 入力を検証・保存して更新後の Issue を返す。
   * @param rawInput - 未検証の入力（HTTP ボディ等）。
   * @returns 更新後の {@link Issue}。
   * @throws {import("zod").ZodError} 入力の形が不正な場合。
   * @throws {IssueValidationError} ドメイン不変条件を満たさない場合。
   * @throws {Error} 対象の Issue が存在しない場合。
   */
  async execute(rawInput: unknown): Promise<Issue> {
    const input: NewIssueInput = NewIssueInputSchema.parse(rawInput);
    const issue = this.mapper.map(input);
    if (!issue.isValid()) {
      throw new IssueValidationError(issue);
    }
    if (!(await this.repository.findById(issue.id))) {
      throw new Error(`issue not found: ${issue.id}`);
    }
    await this.repository.save(issue);
    return issue;
  }
}
