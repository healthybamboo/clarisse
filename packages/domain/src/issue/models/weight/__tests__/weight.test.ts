import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../../../../kernel";
import { InvalidWeightError } from "../invalidWeightError";
import { Weight } from "../weight";

describe("Weight", () => {
  it("正常系: 0.0–1.0（両端含む）は isValid が true", () => {
    expect(new Weight(0).isValid()).toBe(true);
    expect(new Weight(0.42).isValid()).toBe(true);
    expect(new Weight(1).isValid()).toBe(true);
  });

  it("異常系: 範囲外・非有限は isValid が false", () => {
    expect(new Weight(-0.1).isValid()).toBe(false);
    expect(new Weight(1.1).isValid()).toBe(false);
    expect(new Weight(Number.POSITIVE_INFINITY).isValid()).toBe(false);
  });
});

describe("Weight.of", () => {
  it("正常系: 妥当な値は検証済み Weight を返す", () => {
    expect(Weight.of(0.5).value).toBe(0.5);
  });

  it("異常系: 不正な値は InvalidWeightError を送出する", () => {
    expect(() => Weight.of(1.1)).toThrow(InvalidWeightError);
  });

  it("異常系: 送出されるエラーは InvalidValueError を継承する", () => {
    try {
      Weight.of(1.1);
      expect.unreachable("Weight.of は例外を投げるべき");
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidValueError);
    }
  });
});
