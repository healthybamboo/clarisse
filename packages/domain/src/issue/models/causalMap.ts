import type { DomainObject } from "../../kernel";
import type { CausalEdge } from "./causalEdge";
import type { CausalNode } from "./causalNode";
import { NodePosition } from "./nodePosition";

/**
 * {@link CausalMap} の不変条件違反の種別。
 *
 * - `focal-count` … 焦点ノードがちょうど 1 つでない
 * - `dangling-edge` … エッジの from/to が存在しないノードを指す
 * - `backward-flow` … 因果の向き（原因→注目→未来）に逆行するエッジ
 * - `cycle` … エッジが循環している（DAG でない）
 * - `dangling-parent` … {@link CausalNode} の親が存在しないノードを指す
 * - `self-parent` … ノードが自分自身を親に持つ
 * - `invalid-node` … ノード自身の不変条件（{@link CausalNode.isValid}）に違反
 * - `invalid-edge` … エッジ自身の不変条件（{@link CausalEdge.isValid}）に違反
 */
export type CausalMapViolationCode =
  | "focal-count"
  | "dangling-edge"
  | "backward-flow"
  | "cycle"
  | "dangling-parent"
  | "self-parent"
  | "invalid-node"
  | "invalid-edge";

/**
 * {@link CausalMap} の不変条件違反 1 件。
 * @property code - 違反の種別（{@link CausalMapViolationCode}）。
 * @property detail - 具体的な違反内容（対象ノード/エッジの ID など）。
 */
export interface CausalMapViolation {
  code: CausalMapViolationCode;
  detail: string;
}

const POSITION_RANK: Readonly<Record<NodePosition, number>> = {
  [NodePosition.Cause]: 0,
  [NodePosition.Focal]: 1,
  [NodePosition.Future]: 2,
};

/**
 * トピックに一体化した因果グラフ（{@link Issue} が内包する）。
 *
 * ノード集合と有向エッジ集合からなる DAG。焦点ノードを中心に原因（上流）と未来（下流）が
 * 広がる。ID を持たない集約内部の構造なので {@link DomainObject} を直接実装する。集約をまたぐ
 * 不変条件は {@link validate} が全件返し、{@link isValid} はそれと子要素の妥当性から真偽を返す。
 */
export class CausalMap implements DomainObject {
  /** ノード集合（{@link CausalNode}）。 */
  readonly nodes: readonly CausalNode[];
  /** 有向エッジ集合（{@link CausalEdge}）。 */
  readonly edges: readonly CausalEdge[];

  /**
   * @param params - 生成パラメータ。
   * @param params.nodes - ノード集合。
   * @param params.edges - 有向エッジ集合。
   */
  constructor(params: { nodes: readonly CausalNode[]; edges: readonly CausalEdge[] }) {
    this.nodes = params.nodes;
    this.edges = params.edges;
  }

  /**
   * すべての不変条件を満たし、かつ子ノード/エッジが妥当かを再帰的に判定する。
   * @returns 違反が 1 件も無ければ `true`。
   */
  isValid(): boolean {
    return this.validate().length === 0;
  }

  /**
   * 不変条件違反をすべて収集して返す（admin の publish 失敗理由の提示に使う）。
   *
   * 検査内容：焦点ノードはちょうど 1 つ／エッジの from・to は同一マップ内のノード（dangling
   * 禁止）／因果の向きは原因→注目→未来（逆流禁止）／循環禁止（DAG）／親参照は存在するノードで
   * 自己参照でない／各ノード・エッジ自身の {@link CausalNode.isValid} / {@link CausalEdge.isValid}。
   * @returns 違反の配列（{@link CausalMapViolation}）。妥当なら空配列。
   */
  validate(): CausalMapViolation[] {
    const violations: CausalMapViolation[] = [];
    const nodeById = new Map<string, CausalNode>();
    for (const node of this.nodes) {
      nodeById.set(node.id, node);
    }

    const focalCount = this.nodes.filter((n) => n.position === NodePosition.Focal).length;
    if (focalCount !== 1) {
      violations.push({
        code: "focal-count",
        detail: `expected exactly 1 FOCAL node, got ${focalCount}`,
      });
    }

    for (const node of this.nodes) {
      if (!node.isValid()) {
        violations.push({ code: "invalid-node", detail: `node ${node.id}` });
      }
      if (node.parentId !== null) {
        if (node.parentId === node.id) {
          violations.push({ code: "self-parent", detail: `node ${node.id}` });
        } else if (!nodeById.has(node.parentId)) {
          violations.push({
            code: "dangling-parent",
            detail: `node ${node.id} -> parent ${node.parentId}`,
          });
        }
      }
    }

    for (const edge of this.edges) {
      if (!edge.isValid()) {
        violations.push({ code: "invalid-edge", detail: `edge ${edge.id}` });
      }
      const from = nodeById.get(edge.fromNodeId);
      const to = nodeById.get(edge.toNodeId);
      if (!from || !to) {
        violations.push({
          code: "dangling-edge",
          detail: `edge ${edge.id} (${edge.fromNodeId} -> ${edge.toNodeId})`,
        });
        continue;
      }
      if (POSITION_RANK[from.position] > POSITION_RANK[to.position]) {
        violations.push({
          code: "backward-flow",
          detail: `edge ${edge.id}: ${from.position} -> ${to.position}`,
        });
      }
    }

    const cycleNode = this.findCycleNode();
    if (cycleNode !== null) {
      violations.push({ code: "cycle", detail: `cycle through node ${cycleNode}` });
    }

    return violations;
  }

  /**
   * エッジ集合を辿り、循環に含まれるノード ID を 1 つ返す。
   * @returns 循環が見つかればそのノード ID。無ければ `null`。
   */
  private findCycleNode(): string | null {
    const outgoing = new Map<string, string[]>();
    for (const edge of this.edges) {
      const list = outgoing.get(edge.fromNodeId) ?? [];
      list.push(edge.toNodeId);
      outgoing.set(edge.fromNodeId, list);
    }

    const visiting = new Set<string>();
    const done = new Set<string>();
    let found: string | null = null;

    const visit = (id: string): void => {
      if (found !== null || done.has(id)) return;
      if (visiting.has(id)) {
        found = id;
        return;
      }
      visiting.add(id);
      for (const next of outgoing.get(id) ?? []) {
        visit(next);
      }
      visiting.delete(id);
      done.add(id);
    };

    for (const node of this.nodes) {
      visit(node.id);
      if (found !== null) break;
    }
    return found;
  }
}
