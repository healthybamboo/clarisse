import { ValueObjectBase } from "../../../kernel";
import { InvalidConfidenceError } from "./invalidConfidenceError";

/**
 * 因果ノードの確からしさを表す値オブジェクト（0–100 の整数、単位 %）。
 *
 * 「この要因は本当か？」を表す。エッジの {@link Weight}（リンクの強さ）とは別の量。
 * `isValid()` で範囲を検証し、これを保持する {@link CausalNode} の `isValid()` から再帰的に呼ばれる。
 */
export class Confidence extends ValueObjectBase {
  /** 保持する生の数値（0–100 の整数）。 */
  readonly value: number;

  /**
   * 検証せずに包む。妥当性は {@link isValid} で確認する。境界で弾くなら {@link of} を使う。
   * @param value - 確信度候補（0–100 の整数、単位 %）。
   */
  constructor(value: number) {
    super();
    this.value = value;
  }

  /**
   * 0–100 の整数かを判定する。
   * @returns 妥当なら `true`。
   */
  isValid(): boolean {
    return Number.isInteger(this.value) && this.value >= 0 && this.value <= 100;
  }

  /**
   * 検証済みの {@link Confidence} を生成する（不正なら送出）。
   * @param value - 確信度候補。
   * @returns 検証済みの {@link Confidence}。
   * @throws {InvalidConfidenceError} 整数でない、または 0–100 の範囲外の場合。
   */
  static of(value: number): Confidence {
    const confidence = new Confidence(value);
    if (!confidence.isValid()) {
      throw new InvalidConfidenceError(value);
    }
    return confidence;
  }
}
