import {
  CausalEdge,
  CausalLink,
  CausalMap,
  CausalNode,
  Event,
  type EventBranch,
  EventDirection,
  type EventGraph,
  NodePosition,
  Slug,
  Weight,
} from "@clarisse/domain";
import { injectable } from "tsyringe";

/** 焦点まわりを切り出す深さ（イシューの因果マップは小さいので十分に広く取る）。 */
export const ISSUE_GRAPH_DEPTH = 8;

/**
 * イシューの因果グラフを分解した永続化用の部品。
 * @property events - 各ノードに対応する {@link Event}。
 * @property links - 親子関係に対応する {@link CausalLink}。
 * @property focalEventId - 焦点（FOCAL）ノードに対応する事象 ID。
 */
export interface IssueGraphParts {
  events: Event[];
  links: CausalLink[];
  focalEventId: string;
}

/**
 * イシューの編集表現（{@link CausalMap}）と、共有の事象グラフ（{@link Event} / {@link CausalLink}）を
 * 相互変換する（純粋）。
 *
 * エディタは従来どおり「原因/未来ノード＋親」を編集するが、永続化・配信は事象グラフに一本化した
 * （設計: design/EVENT_GRAPH.md, approach A）。原因/未来は中心からの向きで表すので、`position` は
 * 保存せず、リンクの向き（原因は子→親、未来は親→子）に写す。ノードとイベントは ID を共有して安定させる。
 */
@injectable()
export class IssueGraphMapper {
  /**
   * 因果マップを事象・リンク・焦点 ID に分解する（保存用）。
   * @param causalMap - 分解する {@link CausalMap}。
   * @param status - 各事象に付ける公開状態（イシューの状態を継承する）。
   * @returns 分解した {@link IssueGraphParts}。
   * @throws {Error} 焦点（FOCAL）ノードが無い場合。
   */
  toParts(causalMap: CausalMap, status: Event["status"]): IssueGraphParts {
    const focal = causalMap.nodes.find((node) => node.position === NodePosition.Focal);
    if (!focal) {
      throw new Error("因果マップに焦点（FOCAL）ノードがありません");
    }
    const weightBetween = this.weightIndex(causalMap.edges);
    const events = causalMap.nodes.map((node) => this.toEvent(node, status));
    const links = causalMap.nodes
      .filter((node) => node.parentId !== null && node.position !== NodePosition.Focal)
      .map((node) => this.toLink(node, weightBetween));
    return { events, links, focalEventId: focal.id };
  }

  /**
   * 焦点まわりの事象グラフを因果マップへ組み立てる（読み取り用）。
   *
   * 焦点から原因側・未来側へたどったスパニング木を、`position` と `parentId` を持つノード木へ写す。
   * @param focalEventId - 焦点に据える事象の ID。
   * @param graph - 焦点の近傍 {@link EventGraph}。
   * @returns 組み立てた {@link CausalMap}。焦点が無ければ空のマップ。
   */
  toCausalMap(focalEventId: string, graph: EventGraph): CausalMap {
    const focalEvent = graph.findEvent(focalEventId);
    if (!focalEvent) {
      return new CausalMap({ nodes: [], edges: [] });
    }
    const nodes: CausalNode[] = [this.focalNode(focalEvent)];
    const edges: CausalEdge[] = [];

    const walk = (
      branches: readonly EventBranch[],
      direction: EventDirection,
      parentId: string,
    ): void => {
      branches.forEach((branch, index) => {
        const position =
          direction === EventDirection.Cause ? NodePosition.Cause : NodePosition.Future;
        nodes.push(this.branchNode(branch, position, parentId, index));
        edges.push(this.branchEdge(branch, direction, parentId));
        walk(branch.children, direction, branch.event.id);
      });
    };
    walk(
      graph.branches(focalEventId, EventDirection.Cause, ISSUE_GRAPH_DEPTH),
      EventDirection.Cause,
      focalEventId,
    );
    walk(
      graph.branches(focalEventId, EventDirection.Future, ISSUE_GRAPH_DEPTH),
      EventDirection.Future,
      focalEventId,
    );
    return new CausalMap({ nodes, edges });
  }

  /**
   * ノードを事象へ写す。slug はノード ID から決定的に作る（保存のたびに変わらない）。
   * @param node - 変換元の {@link CausalNode}。
   * @param status - 付与する公開状態。
   * @returns 対応する {@link Event}。
   */
  private toEvent(node: CausalNode, status: Event["status"]): Event {
    return new Event({
      id: node.id,
      slug: new Slug(this.slugFor(node.id)),
      title: node.title,
      description: node.description,
      confidence: node.confidence,
      label: node.label,
      status,
      occurredAt: null,
      sources: node.sources,
    });
  }

  /**
   * ノードの親子関係を 1 本のリンクへ写す（向きは position で決める）。
   * @param node - 親を持つ非焦点ノード。
   * @param weightBetween - ノード ID ペア → 重みの索引。
   * @returns 対応する {@link CausalLink}。
   */
  private toLink(node: CausalNode, weightBetween: (a: string, b: string) => number): CausalLink {
    const parentId = node.parentId as string;
    const [fromEventId, toEventId] =
      node.position === NodePosition.Cause ? [node.id, parentId] : [parentId, node.id];
    return new CausalLink({
      id: this.linkIdFor(node.id),
      fromEventId,
      toEventId,
      weight: new Weight(weightBetween(node.id, parentId)),
      order: node.order,
    });
  }

  /**
   * 焦点事象を焦点ノードへ写す。
   * @param event - 焦点の {@link Event}。
   * @returns FOCAL の {@link CausalNode}。
   */
  private focalNode(event: Event): CausalNode {
    return this.makeNode(event, NodePosition.Focal, null, 0);
  }

  /**
   * 枝を指定位置づけのノードへ写す。
   * @param branch - スパニング木の枝。
   * @param position - 位置づけ（CAUSE/FUTURE）。
   * @param parentId - 親ノードの ID。
   * @param order - 兄弟間の表示順。
   * @returns 対応する {@link CausalNode}。
   */
  private branchNode(
    branch: EventBranch,
    position: NodePosition,
    parentId: string,
    order: number,
  ): CausalNode {
    return this.makeNode(branch.event, position, parentId, order);
  }

  /**
   * 枝の親子を 1 本のエッジ（重み表示用）へ写す。向きは分解時と揃える。
   * @param branch - スパニング木の枝。
   * @param direction - 中心から見た向き。
   * @param parentId - 親ノードの ID。
   * @returns 対応する {@link CausalEdge}。
   */
  private branchEdge(branch: EventBranch, direction: EventDirection, parentId: string): CausalEdge {
    const [fromNodeId, toNodeId] =
      direction === EventDirection.Cause
        ? [branch.event.id, parentId]
        : [parentId, branch.event.id];
    return new CausalEdge({
      id: this.linkIdFor(branch.event.id),
      fromNodeId,
      toNodeId,
      weight: new Weight(branch.weight),
    });
  }

  /**
   * 事象から {@link CausalNode} を作る（位置づけ・親・順序を与える）。
   * @param event - 元の {@link Event}。
   * @param position - 位置づけ。
   * @param parentId - 親ノードの ID（ルートは `null`）。
   * @param order - 表示順。
   * @returns 組み立てた {@link CausalNode}。
   */
  private makeNode(
    event: Event,
    position: NodePosition,
    parentId: string | null,
    order: number,
  ): CausalNode {
    return new CausalNode({
      id: event.id,
      position,
      title: event.title,
      description: event.description,
      confidence: event.confidence,
      label: event.label,
      parentId,
      order,
      sources: event.sources,
    });
  }

  /**
   * 因果マップのエッジから「ノード ID ペア → 重み」の索引を作る（どちら向きでも引ける）。
   * @param edges - {@link CausalEdge} の配列。
   * @returns 2 つのノード ID から重みを引く関数（無ければ 0.5）。
   */
  private weightIndex(edges: readonly CausalEdge[]): (a: string, b: string) => number {
    const byPair = new Map<string, number>();
    for (const edge of edges) {
      byPair.set(`${edge.fromNodeId}|${edge.toNodeId}`, edge.weight.value);
      byPair.set(`${edge.toNodeId}|${edge.fromNodeId}`, edge.weight.value);
    }
    return (a, b) => byPair.get(`${a}|${b}`) ?? 0.5;
  }

  /**
   * ノード ID から事象 slug を決定的に作る。
   * @param nodeId - ノードの ID。
   * @returns `ev-` 始まりの slug（英小文字・数字・ハイフン）。
   */
  private slugFor(nodeId: string): string {
    const body = nodeId
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return `ev-${body.length > 0 ? body : "0"}`;
  }

  /**
   * ノード ID からリンク ID を決定的に作る（1 ノード＝1 親リンク）。
   * @param nodeId - 子ノードの ID。
   * @returns リンクの ID。
   */
  private linkIdFor(nodeId: string): string {
    return `ln-${nodeId}`;
  }
}
