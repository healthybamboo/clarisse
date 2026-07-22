import type { Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import type { IssueMetaCommand } from "./issueMetaCommand.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueDraftMapper } from "./mapper/issueDraft.mapper.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";

/**
 * メタ入力だけから Issue の下書きを作成するユースケース（エディタの新規作成フォーム用）。
 *
 * 因果マップは「焦点ノードがちょうど 1 つ」でなければ妥当にならないため、見出し・リードを写した
 * 焦点ノードを 1 つだけ持つマップを添えて保存する。原因・未来ノードは作成後に足す。
 */
@injectable()
export class CreateIssueDraft {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_DRAFT_MAPPER) private readonly draftMapper: IssueDraftMapper,
  ) {}

  /**
   * 下書きを保存して、作成した Issue を返す。
   * @param meta - interface 層で検証済みのメタ入力（{@link IssueMetaCommand}）。
   * @param focalNodeId - 生成する焦点ノードの ID（UUID 文字列）。
   * @returns 作成した {@link Issue}。
   * @throws {IssueValidationError} ドメイン不変条件を満たさない場合。
   * @throws {Error} 同じ ID の Issue が既に存在する場合。
   */
  async execute(meta: IssueMetaCommand, focalNodeId: string): Promise<Issue> {
    const issue = this.inputMapper.map(this.draftMapper.map(meta, focalNodeId));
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
