import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../../../../kernel";
import { Confidence } from "../confidence";
import { InvalidConfidenceError } from "../invalidConfidenceError";

describe("Confidence", () => {
  it("正常系: 0–100 の整数は isValid が true", () => {
    expect(new Confidence(0).isValid()).toBe(true);
    expect(new Confidence(78).isValid()).toBe(true);
    expect(new Confidence(100).isValid()).toBe(true);
  });

  it("異常系: 範囲外・非整数は isValid が false", () => {
    expect(new Confidence(-1).isValid()).toBe(false);
    expect(new Confidence(101).isValid()).toBe(false);
    expect(new Confidence(78.5).isValid()).toBe(false);
    expect(new Confidence(Number.NaN).isValid()).toBe(false);
  });
});

describe("Confidence.of", () => {
  it("正常系: 妥当な値は検証済み Confidence を返す", () => {
    expect(Confidence.of(78).value).toBe(78);
  });

  it("異常系: 不正な値は InvalidConfidenceError を送出する", () => {
    expect(() => Confidence.of(101)).toThrow(InvalidConfidenceError);
  });

  it("異常系: 送出されるエラーは InvalidValueError を継承する", () => {
    try {
      Confidence.of(101);
      expect.unreachable("Confidence.of は例外を投げるべき");
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidValueError);
    }
  });
});
