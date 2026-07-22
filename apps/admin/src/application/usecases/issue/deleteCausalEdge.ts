import type { Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueCommandMapper } from "./mapper/issueCommand.mapper.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";

/**
 * 因果マップのエッジを 1 件削除する。ノードは残す（線だけを外す）。
 */
@injectable()
export class DeleteCausalEdge {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_COMMAND_MAPPER) private readonly commandMapper: IssueCommandMapper,
  ) {}

  /**
   * エッジを削除して保存し、更新後の Issue を返す。
   * @param issueId - 対象の Issue ID。
   * @param edgeId - 削除するエッジ ID。
   * @returns 更新後の {@link Issue}。
   * @throws {Error} 対象の Issue またはエッジが存在しない場合。
   * @throws {IssueValidationError} 更新後の Issue がドメイン不変条件を満たさない場合。
   */
  async execute(issueId: string, edgeId: string): Promise<Issue> {
    const current = await this.repository.findById(issueId);
    if (!current) {
      throw new Error(`issue not found: ${issueId}`);
    }
    const command = this.commandMapper.map(current);
    if (!command.causalMap.edges.some((e) => e.id === edgeId)) {
      throw new Error(`causal edge not found: ${edgeId}`);
    }
    const edges = command.causalMap.edges.filter((e) => e.id !== edgeId);

    const updated = this.inputMapper.map({
      ...command,
      causalMap: { ...command.causalMap, edges },
    });
    if (!updated.isValid()) {
      throw new IssueValidationError(updated);
    }
    await this.repository.save(updated);
    return updated;
  }
}
