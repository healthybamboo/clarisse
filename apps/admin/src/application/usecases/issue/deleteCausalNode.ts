import type { Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueCommandMapper } from "./mapper/issueCommand.mapper.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";

/**
 * 因果マップのノードを 1 件削除する。
 *
 * ぶら下がりを残さないため、削除したノードに接続するエッジも同時に落とし、子ノードは削除された
 * ノードの親へ繋ぎ替える（孤立させない）。焦点ノードは削除できない（マップに必ず 1 つ必要）。
 */
@injectable()
export class DeleteCausalNode {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_COMMAND_MAPPER) private readonly commandMapper: IssueCommandMapper,
  ) {}

  /**
   * ノードを削除して保存し、更新後の Issue を返す。
   * @param issueId - 対象の Issue ID。
   * @param nodeId - 削除するノード ID。
   * @returns 更新後の {@link Issue}。
   * @throws {Error} 対象の Issue またはノードが存在しない場合。
   * @throws {IssueValidationError} 更新後の Issue がドメイン不変条件を満たさない場合（焦点ノードの削除など）。
   */
  async execute(issueId: string, nodeId: string): Promise<Issue> {
    const current = await this.repository.findById(issueId);
    if (!current) {
      throw new Error(`issue not found: ${issueId}`);
    }
    const command = this.commandMapper.map(current);
    const target = command.causalMap.nodes.find((n) => n.id === nodeId);
    if (!target) {
      throw new Error(`causal node not found: ${nodeId}`);
    }

    const nodes = command.causalMap.nodes
      .filter((n) => n.id !== nodeId)
      .map((n) => (n.parentId === nodeId ? { ...n, parentId: target.parentId } : n));
    const edges = command.causalMap.edges.filter(
      (e) => e.fromNodeId !== nodeId && e.toNodeId !== nodeId,
    );

    const updated = this.inputMapper.map({ ...command, causalMap: { nodes, edges } });
    if (!updated.isValid()) {
      throw new IssueValidationError(updated);
    }
    await this.repository.save(updated);
    return updated;
  }
}
