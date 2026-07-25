import { NodePosition } from "@clarisse/domain";
import type { GeneratedCausalNode } from "../../ports/issueDraftGenerator.ts";
import type { CausalEdgeCommand, CausalNodeCommand } from "./newIssueCommand.ts";

/**
 * AI が生成した入れ子ノードを、平坦なコマンド列＋親へ向かうエッジへ展開して追記する。
 *
 * 因果の向きは「原因 → 注目 → 未来」。原因ノードは親（注目 or 親原因）へ向けて張り、
 * 未来ノードは親（注目 or 親未来）から自分へ向けて張る。表示順は同じ位置づけの既存ノードの
 * 末尾に続けて採番するので、**既存マップへの追記（生成での新規／既存事象への広げ）両方**で使える。
 * @param nextId - ID を採番する関数（呼ぶたびに新しい一意 ID を返す）。
 * @param sources - 生成されたノード群（同じ位置づけ・同じ階層）。
 * @param position - 付与する位置づけ（原因 or 未来）。
 * @param parentId - 親ノードの ID。
 * @param nodes - 追記先のノードコマンド配列（この関数が push する）。
 * @param edges - 追記先のエッジコマンド配列（この関数が push する）。
 */
export function appendGeneratedBranch(
  nextId: () => string,
  sources: readonly GeneratedCausalNode[],
  position: NodePosition.Cause | NodePosition.Future,
  parentId: string,
  nodes: CausalNodeCommand[],
  edges: CausalEdgeCommand[],
): void {
  for (const source of sources) {
    const id = nextId();
    nodes.push({
      id,
      position,
      title: source.title,
      description: source.description,
      confidence: source.confidence,
      label: source.label,
      parentId,
      order: nodes.filter((n) => n.position === position).length,
      sources: source.sources,
    });
    edges.push(
      position === NodePosition.Cause
        ? { id: nextId(), fromNodeId: id, toNodeId: parentId, weight: source.weight }
        : { id: nextId(), fromNodeId: parentId, toNodeId: id, weight: source.weight },
    );
    appendGeneratedBranch(nextId, source.children, position, id, nodes, edges);
  }
}
