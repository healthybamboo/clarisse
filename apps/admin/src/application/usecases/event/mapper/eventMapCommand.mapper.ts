import {
  type CausalLink,
  type DualMapper,
  type Event,
  type EventBranch,
  EventDirection,
  type EventGraph,
  NodePosition,
} from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { CausalEdgeCommand, CausalNodeCommand } from "../../issue/newIssueCommand.ts";
import { EVENT_MAP_DEPTH, type EventMapCommand } from "../eventMapCommand.ts";

/**
 * 共有の事象グラフ ＋ 焦点 ID → 編集用の地図コマンド（T = {@link EventMapCommand}）。
 *
 * 焦点から原因側・未来側へたどったスパニング木を、`position` と `parentId` を持つ平坦なノード列へ
 * 写す（イシュー編集の因果マップタブが読むのと同じ形）。エッジの ID は**実際の
 * {@link CausalLink} の ID** を使うので、画面から外したエッジをそのまま削除できる。
 * ドメイン `CausalMap` を経由しないので、Issue が無くても地図を描ける。
 */
@injectable()
export class EventMapCommandMapper implements DualMapper<EventGraph, string, EventMapCommand> {
  /**
   * 焦点まわりの事象グラフを編集用の地図コマンドへ写す。
   * @param graph - 焦点の近傍 {@link EventGraph}。
   * @param focalEventId - 中心に据える事象の ID。
   * @returns 組み立てた {@link EventMapCommand}。焦点が近傍に無ければ空の地図。
   */
  map(graph: EventGraph, focalEventId: string): EventMapCommand {
    const focal = graph.findEvent(focalEventId);
    if (!focal) {
      return { nodes: [], edges: [] };
    }
    const nodes: CausalNodeCommand[] = [this.toNode(focal, NodePosition.Focal, null, 0)];
    const edges: CausalEdgeCommand[] = [];

    const walk = (
      branches: readonly EventBranch[],
      direction: EventDirection,
      parentId: string,
    ): void => {
      branches.forEach((branch, index) => {
        const position =
          direction === EventDirection.Cause ? NodePosition.Cause : NodePosition.Future;
        nodes.push(this.toNode(branch.event, position, parentId, index));
        const edge = this.toEdge(graph, branch, direction, parentId);
        if (edge) edges.push(edge);
        walk(branch.children, direction, branch.event.id);
      });
    };
    walk(
      graph.branches(focalEventId, EventDirection.Cause, EVENT_MAP_DEPTH),
      EventDirection.Cause,
      focalEventId,
    );
    walk(
      graph.branches(focalEventId, EventDirection.Future, EVENT_MAP_DEPTH),
      EventDirection.Future,
      focalEventId,
    );
    return { nodes, edges };
  }

  /**
   * 事象をノードコマンドへ写す（VO は素の値へ戻す）。
   * @param event - 元の {@link Event}。
   * @param position - 位置づけ（焦点/原因/未来）。
   * @param parentId - 親ノードの ID。焦点は `null`。
   * @param order - 兄弟間の表示順。
   * @returns 対応する {@link CausalNodeCommand}。
   */
  private toNode(
    event: Event,
    position: NodePosition,
    parentId: string | null,
    order: number,
  ): CausalNodeCommand {
    return {
      id: event.id,
      position,
      title: { ...event.title },
      description: { ...event.description },
      confidence: event.confidence.value,
      label: event.label,
      parentId,
      order,
      sources: event.sources.map((source) => ({
        outlet: source.outlet,
        title: source.title,
        url: source.url,
        note: { ...source.note },
      })),
    };
  }

  /**
   * 枝と親を結ぶ実リンクをエッジコマンドへ写す。
   * @param graph - 近傍グラフ（リンクの実 ID を引くのに使う）。
   * @param branch - スパニング木の枝。
   * @param direction - 中心から見た向き。
   * @param parentId - 親ノードの ID。
   * @returns 対応する {@link CausalEdgeCommand}。実リンクが見つからなければ `null`。
   */
  private toEdge(
    graph: EventGraph,
    branch: EventBranch,
    direction: EventDirection,
    parentId: string,
  ): CausalEdgeCommand | null {
    const [fromNodeId, toNodeId] =
      direction === EventDirection.Cause
        ? [branch.event.id, parentId]
        : [parentId, branch.event.id];
    const link = graph.links.find(
      (candidate: CausalLink) =>
        candidate.fromEventId === fromNodeId && candidate.toEventId === toNodeId,
    );
    if (!link) return null;
    return { id: link.id, fromNodeId, toNodeId, weight: branch.weight };
  }
}
