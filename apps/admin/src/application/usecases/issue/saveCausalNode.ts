import { type Issue, NodePosition } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueCommandMapper } from "./mapper/issueCommand.mapper.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";
import type { CausalNodeCommand } from "./newIssueCommand.ts";

/**
 * 因果マップのノードを 1 件 upsert する（同じ ID があれば置換、無ければ追加）。
 *
 * 追加時の表示順は同じ位置づけの末尾に付ける。親を指定しない原因/未来ノードは**焦点ノードに
 * ぶら下げる**（reader は焦点ノードの子から原因ツリー/未来ツリーを組み立てるため、親なしのまま
 * だと配信しても描画されない）。焦点ノードがちょうど 1 つ・DAG といった構造の不変条件は保存前に
 * {@link Issue.isValid} で検証する（違反なら保存しない）。
 */
@injectable()
export class SaveCausalNode {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_COMMAND_MAPPER) private readonly commandMapper: IssueCommandMapper,
  ) {}

  /**
   * ノードを upsert して保存し、更新後の Issue を返す。
   * @param issueId - 対象の Issue ID。
   * @param node - 検証済みのノードコマンド（{@link CausalNodeCommand}）。
   * @returns 更新後の {@link Issue}。
   * @throws {Error} 対象の Issue が存在しない場合。
   * @throws {IssueValidationError} 更新後の Issue がドメイン不変条件を満たさない場合。
   */
  async execute(issueId: string, node: CausalNodeCommand): Promise<Issue> {
    const current = await this.repository.findById(issueId);
    if (!current) {
      throw new Error(`issue not found: ${issueId}`);
    }
    const command = this.commandMapper.map(current);
    const existingIndex = command.causalMap.nodes.findIndex((n) => n.id === node.id);
    const nodes = [...command.causalMap.nodes];
    const parentId = node.parentId ?? this.focalParentFor(nodes, node);
    if (existingIndex >= 0) {
      nodes[existingIndex] = { ...node, parentId, order: nodes[existingIndex].order };
    } else {
      nodes.push({ ...node, parentId, order: this.nextOrder(nodes, node) });
    }

    const updated = this.inputMapper.map({
      ...command,
      causalMap: { ...command.causalMap, nodes },
    });
    if (!updated.isValid()) {
      throw new IssueValidationError(updated);
    }
    await this.repository.save(updated);
    return updated;
  }

  /**
   * 親を指定しない原因/未来ノードがぶら下がるべき焦点ノードの ID を求める。
   *
   * reader は焦点ノードの子から原因ツリー/未来ツリーを組み立てるので、最上位の原因/未来は
   * 焦点ノードを親に持つ必要がある。焦点ノード自身と、焦点ノードが無いマップは `null` のまま返す。
   * @param nodes - 既存のノード群。
   * @param node - 保存するノード。
   * @returns ぶら下げ先のノード ID。無ければ `null`。
   */
  private focalParentFor(
    nodes: readonly CausalNodeCommand[],
    node: CausalNodeCommand,
  ): string | null {
    if (node.position === NodePosition.Focal) return null;
    return nodes.find((n) => n.position === NodePosition.Focal && n.id !== node.id)?.id ?? null;
  }

  /**
   * 同じ位置づけの兄弟の末尾に来る表示順を求める。
   * @param nodes - 既存のノード群。
   * @param node - 追加するノード。
   * @returns 付与する表示順。
   */
  private nextOrder(nodes: readonly CausalNodeCommand[], node: CausalNodeCommand): number {
    const siblings = nodes.filter((n) => n.position === node.position);
    return siblings.reduce((max, n) => Math.max(max, n.order), -1) + 1;
  }
}
