import { EntityBase } from "../../kernel";
import type { Weight } from "./weight";

/**
 * 因果ノード間の有向エッジ（因果の矢印）。
 *
 * from・to は同一 {@link CausalMap} 内のノード ID を指す（{@link CausalMap} が担保）。
 * 因果の流れは原因 → 注目 → 未来 の向きで、逆流は不正。
 */
export class CausalEdge extends EntityBase {
  /** 起点ノードの ID。 */
  readonly fromNodeId: string;
  /** 終点ノードの ID。 */
  readonly toNodeId: string;
  /** リンクの強さ（{@link Weight}。0.0–1.0）。 */
  readonly weight: Weight;

  /**
   * @param params - 生成パラメータ。
   * @param params.id - 一意な ID（UUID 文字列）。
   * @param params.fromNodeId - 起点ノードの ID。
   * @param params.toNodeId - 終点ノードの ID。
   * @param params.weight - リンクの強さ（{@link Weight}）。
   */
  constructor(params: { id: string; fromNodeId: string; toNodeId: string; weight: Weight }) {
    super(params.id);
    this.fromNodeId = params.fromNodeId;
    this.toNodeId = params.toNodeId;
    this.weight = params.weight;
  }

  /**
   * 重みの妥当性（再帰）と、from/to が非空・相異なることを判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return (
      this.weight.isValid() &&
      this.fromNodeId.length > 0 &&
      this.toNodeId.length > 0 &&
      this.fromNodeId !== this.toNodeId
    );
  }
}
