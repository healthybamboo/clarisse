import type { Issue } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueCommandMapper } from "./mapper/issueCommand.mapper.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";
import type { CausalEdgeCommand } from "./newIssueCommand.ts";

/**
 * 因果マップのエッジを 1 件 upsert する（同じ ID があれば置換、無ければ追加）。
 *
 * 因果の向き（原因→注目→未来）・循環禁止・ぶら下がり禁止は保存前に
 * {@link Issue.isValid} で検証する（違反なら保存しない）。
 */
@injectable()
export class SaveCausalEdge {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_COMMAND_MAPPER) private readonly commandMapper: IssueCommandMapper,
  ) {}

  /**
   * エッジを upsert して保存し、更新後の Issue を返す。
   * @param issueId - 対象の Issue ID。
   * @param edge - 検証済みのエッジコマンド（{@link CausalEdgeCommand}）。
   * @returns 更新後の {@link Issue}。
   * @throws {Error} 対象の Issue が存在しない場合。
   * @throws {IssueValidationError} 更新後の Issue がドメイン不変条件を満たさない場合。
   */
  async execute(issueId: string, edge: CausalEdgeCommand): Promise<Issue> {
    const current = await this.repository.findById(issueId);
    if (!current) {
      throw new Error(`issue not found: ${issueId}`);
    }
    const command = this.commandMapper.map(current);
    const index = command.causalMap.edges.findIndex((e) => e.id === edge.id);
    const edges = [...command.causalMap.edges];
    if (index >= 0) {
      edges[index] = edge;
    } else {
      edges.push(edge);
    }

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
