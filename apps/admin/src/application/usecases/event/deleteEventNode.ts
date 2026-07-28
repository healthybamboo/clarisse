import { CausalLink, type EventGraph, NodePosition } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { EventGraphRepository } from "../../ports/eventGraphRepository.ts";
import { EVENT_MAP_DEPTH } from "./eventMapCommand.ts";
import type { EventMapCommandMapper } from "./mapper/eventMapCommand.mapper.ts";

/**
 * 事象を中心にした地図から、ノード 1 件を外すユースケース（Issue を介さない）。
 *
 * **事象そのものは消さない**（共有グラフの節なので、他の地図でも使われうる。設計:
 * design/EVENT_GRAPH.md）。この地図との繋がり＝リンクだけを外し、ぶら下がっていた子は外した
 * ノードの親へ繋ぎ替える（孤立させない）。中心の事象は外せない。
 */
@injectable()
export class DeleteEventNode {
  constructor(
    @inject(TOKENS.EVENT_GRAPH_REPOSITORY) private readonly graphs: EventGraphRepository,
    @inject(TOKENS.EVENT_MAP_COMMAND_MAPPER) private readonly mapper: EventMapCommandMapper,
  ) {}

  /**
   * ノードをこの地図から外す（リンクを削除し、子を親へ繋ぎ替える）。
   * @param focalEventId - 中心に据えている事象の ID。
   * @param nodeId - 外す事象の ID。
   * @returns なし。
   * @throws {Error} 中心の事象を指定した場合、またはこの地図に無い事象を指定した場合。
   */
  async execute(focalEventId: string, nodeId: string): Promise<void> {
    if (nodeId === focalEventId) {
      throw new Error("中心の事象はこの地図から外せません。");
    }
    const graph = await this.graphs.findGraphAround(focalEventId, EVENT_MAP_DEPTH);
    const map = this.mapper.map(graph, focalEventId);
    const target = map.nodes.find((node) => node.id === nodeId);
    if (!target) {
      throw new Error(`この地図に事象がありません（id: ${nodeId}）。`);
    }

    // 子は外すノードの親（無ければ焦点）へ繋ぎ替える。リンクは ID を保ったまま端点だけ張り替える。
    const nextParentId = target.parentId ?? focalEventId;
    const rewired = new Set<string>();
    for (const child of map.nodes.filter((node) => node.parentId === nodeId)) {
      const link = this.linkBetween(graph, child.id, nodeId);
      if (!link) continue;
      const [fromEventId, toEventId] =
        child.position === NodePosition.Cause ? [child.id, nextParentId] : [nextParentId, child.id];
      await this.graphs.saveLink(
        new CausalLink({
          id: link.id,
          fromEventId,
          toEventId,
          weight: link.weight,
          order: link.order,
        }),
      );
      rewired.add(link.id);
    }

    for (const link of graph.links) {
      const touches = link.fromEventId === nodeId || link.toEventId === nodeId;
      if (touches && !rewired.has(link.id)) {
        await this.graphs.deleteLink(link.id);
      }
    }
  }

  /**
   * 2 つの事象を結ぶリンクを向き問わず 1 本引く。
   * @param graph - 焦点まわりのグラフ。
   * @param a - 一方の事象 ID。
   * @param b - もう一方の事象 ID。
   * @returns 見つかった {@link CausalLink}。無ければ `undefined`。
   */
  private linkBetween(graph: EventGraph, a: string, b: string): CausalLink | undefined {
    return graph.links.find(
      (link) =>
        (link.fromEventId === a && link.toEventId === b) ||
        (link.fromEventId === b && link.toEventId === a),
    );
  }
}
