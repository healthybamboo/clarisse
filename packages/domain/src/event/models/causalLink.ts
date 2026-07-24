import type { Source } from "../../issue/models/source";
import type { Weight } from "../../issue/models/weight";
import { EntityBase } from "../../kernel";

/**
 * 事象間の有向リンク（因果の矢印）。向きは常に **原因 → 結果**。
 *
 * どの {@link Event} も複数の原因・複数の結果を持てる。中心をすげ替えても向きは変わらないので、
 * 「原因か未来か」はこのリンクをどちら向きにたどったかで決まる。
 */
export class CausalLink extends EntityBase {
  /** 原因側の {@link Event} の ID。 */
  readonly fromEventId: string;
  /** 結果側の {@link Event} の ID。 */
  readonly toEventId: string;
  /** リンクの強さ（{@link Weight}。0.0–1.0）。 */
  readonly weight: Weight;
  /** 同じ端点から伸びるリンクの表示順（昇順）。 */
  readonly order: number;
  /** このリンク（因果の主張）を裏づける出典（{@link Source}）。無ければ空配列。 */
  readonly sources: readonly Source[];

  /**
   * @param params - 生成パラメータ。
   * @param params.id - 一意な ID（UUID 文字列）。
   * @param params.fromEventId - 原因側の事象 ID。
   * @param params.toEventId - 結果側の事象 ID。
   * @param params.weight - リンクの強さ（{@link Weight}）。
   * @param params.order - 表示順。省略時は 0。
   * @param params.sources - 出典（{@link Source}）。省略時は空配列。
   */
  constructor(params: {
    id: string;
    fromEventId: string;
    toEventId: string;
    weight: Weight;
    order?: number;
    sources?: readonly Source[];
  }) {
    super(params.id);
    this.fromEventId = params.fromEventId;
    this.toEventId = params.toEventId;
    this.weight = params.weight;
    this.order = params.order ?? 0;
    this.sources = params.sources ?? [];
  }

  /**
   * 重みと各出典の妥当性（再帰）と、from/to が非空・相異なる（自己ループでない）ことを判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return (
      this.weight.isValid() &&
      this.fromEventId.length > 0 &&
      this.toEventId.length > 0 &&
      this.fromEventId !== this.toEventId &&
      this.sources.every((source) => source.isValid())
    );
  }
}
