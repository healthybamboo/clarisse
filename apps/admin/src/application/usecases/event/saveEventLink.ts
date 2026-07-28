import { CausalLink, EventGraph, Weight } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { EventGraphRepository } from "../../ports/eventGraphRepository.ts";
import type { CausalEdgeCommand } from "../issue/newIssueCommand.ts";
import { EventGraphValidationError } from "./eventGraphValidationError.ts";
import { EVENT_MAP_DEPTH } from "./eventMapCommand.ts";

/**
 * 事象を中心にした地図のエッジ（＝因果リンク）を 1 本 upsert するユースケース（Issue を介さない）。
 *
 * 端点はどちらもこの地図にある事象でなければならない（見えていない事象へは張らせない）。
 * 自己ループ・重複・循環は保存前に `EventGraph.isValid()` で弾く。
 */
@injectable()
export class SaveEventLink {
  constructor(
    @inject(TOKENS.EVENT_GRAPH_REPOSITORY) private readonly graphs: EventGraphRepository,
  ) {}

  /**
   * エッジを upsert して保存する。
   * @param focalEventId - 中心に据えている事象の ID。
   * @param edge - 検証済みのエッジコマンド（{@link CausalEdgeCommand}）。
   * @returns なし。
   * @throws {Error} 焦点、または端点の事象がこの地図に無い場合。
   * @throws {EventGraphValidationError} 保存後のグラフが不変条件を満たさない場合。
   */
  async execute(focalEventId: string, edge: CausalEdgeCommand): Promise<void> {
    const graph = await this.graphs.findGraphAround(focalEventId, EVENT_MAP_DEPTH);
    if (!graph.findEvent(focalEventId)) {
      throw new Error(`事象が見つかりません（id: ${focalEventId}）。`);
    }
    if (!graph.findEvent(edge.fromNodeId) || !graph.findEvent(edge.toNodeId)) {
      throw new Error("この地図にない事象へはエッジを張れません。");
    }

    const previous = graph.links.find((link) => link.id === edge.id);
    const link = new CausalLink({
      id: edge.id,
      fromEventId: edge.fromNodeId,
      toEventId: edge.toNodeId,
      weight: Weight.of(edge.weight),
      // 同じ終点に集まる既存リンク数を表示順に採る（末尾に並ぶ）。
      order: previous?.order ?? graph.links.filter((l) => l.toEventId === edge.toNodeId).length,
    });

    const next = new EventGraph({
      events: graph.events,
      links: [...graph.links.filter((l) => l.id !== link.id), link],
    });
    if (!next.isValid()) {
      throw new EventGraphValidationError(next);
    }
    await this.graphs.saveLink(link);
  }
}
