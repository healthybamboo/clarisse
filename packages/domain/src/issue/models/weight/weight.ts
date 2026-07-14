import { ValueObjectBase } from "../../../kernel";
import { InvalidWeightError } from "./invalidWeightError";

/**
 * 因果エッジの強さを表す値オブジェクト（0.0–1.0）。
 *
 * 「このリンクはどれだけ強いか」を表す（描画では線の太さ）。ノードの {@link Confidence} とは
 * 別の量。`isValid()` で範囲を検証し、{@link CausalEdge} の `isValid()` から再帰的に呼ばれる。
 */
export class Weight extends ValueObjectBase {
  /** 保持する生の数値（0.0–1.0）。 */
  readonly value: number;

  /**
   * 検証せずに包む。妥当性は {@link isValid} で確認する。境界で弾くなら {@link of} を使う。
   * @param value - 重み候補（0.0–1.0、両端含む）。
   */
  constructor(value: number) {
    super();
    this.value = value;
  }

  /**
   * 0.0–1.0（両端含む）の有限数かを判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return Number.isFinite(this.value) && this.value >= 0 && this.value <= 1;
  }

  /**
   * 検証済みの {@link Weight} を生成する（不正なら送出）。
   * @param value - 重み候補。
   * @returns 検証済みの {@link Weight}。
   * @throws {InvalidWeightError} 有限数でない、または 0.0–1.0 の範囲外の場合。
   */
  static of(value: number): Weight {
    const weight = new Weight(value);
    if (!weight.isValid()) {
      throw new InvalidWeightError(value);
    }
    return weight;
  }
}
