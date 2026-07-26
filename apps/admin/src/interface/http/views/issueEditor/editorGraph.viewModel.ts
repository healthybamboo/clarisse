import type {
  CausalEdgeCommand,
  CausalNodeCommand,
} from "../../../../application/usecases/issue/newIssueCommand.ts";

// エディタの表示に使うグラフの view-model（presentation DTO）。ドメインの CausalMap/CausalNode/
// CausalEdge を撤去する過程で、ビューは domain クラスではなく**平坦なコマンド形**を読む
// （設計: design/EVENT_GRAPH.md）。i18n は解決前の I18nText、確からしさ・重みは素の数値。
// ルートが Issue から組み立てて渡す（ビューは domain を import しない）。

/**
 * エディタの因果ノード 1 件（{@link CausalNodeCommand} と同形の presentation DTO）。
 */
export type EditorNode = CausalNodeCommand;

/**
 * エディタの因果エッジ 1 件（{@link CausalEdgeCommand} と同形の presentation DTO）。
 */
export type EditorEdge = CausalEdgeCommand;

/**
 * エディタが描く焦点まわりのグラフ（原因/未来ノードとエッジ）。
 * @property nodes - 焦点・原因・未来のノード（{@link EditorNode}）。
 * @property edges - ノード間のエッジ（{@link EditorEdge}）。
 */
export interface EditorGraph {
  nodes: EditorNode[];
  edges: EditorEdge[];
}
