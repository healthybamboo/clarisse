import { type Issue, NodePosition } from "@clarisse/domain";
import { t } from "@clarisse/i18n";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { EventGraphRepository } from "../../ports/eventGraphRepository.ts";
import type { IssueRepository } from "../../ports/issueRepository.ts";
import { IssueValidationError } from "./issueValidationError.ts";
import type { IssueCommandMapper } from "./mapper/issueCommand.mapper.ts";
import type { IssueInputMapper } from "./mapper/issueInput.mapper.ts";
import type { CausalNodeCommand } from "./newIssueCommand.ts";

/**
 * 既存の事象を、このイシューの因果マップに原因/未来としてリンクするユースケース。
 *
 * 「新しく作る」のではなく**共有の事象を再利用**する（設計: design/EVENT_GRAPH.md, approach B）。
 * 事象の内容をそのまま持つノードを焦点の直下に足し、保存時に共有事象へのリンクが張られる
 * （事象は id を共有するので upsert で二重化しない）。既に因果マップにある事象は足さない。
 */
@injectable()
export class LinkExistingEvent {
  constructor(
    @inject(TOKENS.ISSUE_REPOSITORY) private readonly repository: IssueRepository,
    @inject(TOKENS.EVENT_GRAPH_REPOSITORY) private readonly graphs: EventGraphRepository,
    @inject(TOKENS.ISSUE_INPUT_MAPPER) private readonly inputMapper: IssueInputMapper,
    @inject(TOKENS.ISSUE_COMMAND_MAPPER) private readonly commandMapper: IssueCommandMapper,
  ) {}

  /**
   * 既存事象をリンクして保存し、更新後の Issue を返す。
   * @param issueId - 対象の Issue ID。
   * @param eventId - リンクする既存事象の ID。
   * @param direction - 焦点から見た向き（原因 or 未来）。
   * @returns 更新後の {@link Issue}。
   * @throws {Error} Issue・事象が存在しない、または既にリンク済みの場合。
   * @throws {IssueValidationError} 更新後の Issue がドメイン不変条件を満たさない場合。
   */
  async execute(
    issueId: string,
    eventId: string,
    direction: NodePosition.Cause | NodePosition.Future,
  ): Promise<Issue> {
    const current = await this.repository.findById(issueId);
    if (!current) {
      throw new Error(`イシューが見つかりません（id: ${issueId}）。`);
    }
    const event = await this.graphs.findEvent(eventId);
    if (!event) {
      throw new Error(`事象が見つかりません（id: ${eventId}）。`);
    }
    const command = this.commandMapper.map(current);
    if (command.causalMap.nodes.some((node) => node.id === eventId)) {
      throw new Error(`この事象は既にこの地図にあります: ${t(event.title, "ja")}`);
    }
    const focalId = command.causalMap.nodes.find(
      (node) => node.position === NodePosition.Focal,
    )?.id;
    if (!focalId) {
      throw new Error("焦点ノードがありません。");
    }

    const node: CausalNodeCommand = {
      id: event.id,
      position: direction,
      title: event.title,
      description: event.description,
      confidence: event.confidence.value,
      label: event.label,
      parentId: focalId,
      order: this.nextOrder(command.causalMap.nodes, direction),
      sources: event.sources.map((source) => ({
        outlet: source.outlet,
        title: source.title,
        url: source.url,
        note: source.note,
      })),
    };
    const updated = this.inputMapper.map({
      ...command,
      causalMap: { ...command.causalMap, nodes: [...command.causalMap.nodes, node] },
    });
    if (!updated.isValid()) {
      throw new IssueValidationError(updated);
    }
    await this.repository.save(updated);
    return updated;
  }

  /**
   * 同じ位置づけの兄弟の末尾に来る表示順を求める。
   * @param nodes - 既存のノード群。
   * @param position - 追加する位置づけ。
   * @returns 付与する表示順。
   */
  private nextOrder(nodes: readonly CausalNodeCommand[], position: NodePosition): number {
    const siblings = nodes.filter((node) => node.position === position);
    return siblings.reduce((max, node) => Math.max(max, node.order), -1) + 1;
  }
}
