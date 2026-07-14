import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../../../../kernel";
import { InvalidPositionValueError } from "../invalidPositionValueError";
import { PositionValue } from "../positionValue";

describe("PositionValue", () => {
  it("正常系: -1.0〜+1.0（両端含む）は isValid が true", () => {
    expect(new PositionValue(-1).isValid()).toBe(true);
    expect(new PositionValue(0).isValid()).toBe(true);
    expect(new PositionValue(1).isValid()).toBe(true);
  });

  it("異常系: 範囲外・非有限は isValid が false", () => {
    expect(new PositionValue(-1.5).isValid()).toBe(false);
    expect(new PositionValue(1.01).isValid()).toBe(false);
    expect(new PositionValue(Number.NaN).isValid()).toBe(false);
  });
});

describe("PositionValue.of", () => {
  it("正常系: 妥当な値は検証済み PositionValue を返す", () => {
    expect(PositionValue.of(0.7).value).toBe(0.7);
  });

  it("異常系: 送出されるエラーは InvalidPositionValueError かつ InvalidValueError 継承", () => {
    expect(() => PositionValue.of(1.5)).toThrow(InvalidPositionValueError);
    try {
      PositionValue.of(1.5);
      expect.unreachable("PositionValue.of は例外を投げるべき");
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidValueError);
    }
  });
});
