import { describe, expect, it } from "vitest";
import { PositionValue } from "../positionValue";
import { deriveBucket, NEUTRAL_BAND, StanceBucket } from "../stanceBucket";

describe("deriveBucket", () => {
  it("正常系: 中立帯（|v| <= NEUTRAL_BAND）は Neutral", () => {
    expect(deriveBucket(new PositionValue(0))).toBe(StanceBucket.Neutral);
    expect(deriveBucket(new PositionValue(NEUTRAL_BAND))).toBe(StanceBucket.Neutral);
    expect(deriveBucket(new PositionValue(-NEUTRAL_BAND))).toBe(StanceBucket.Neutral);
  });

  it("正常系: 中立帯より負側は Left（是正）", () => {
    expect(deriveBucket(new PositionValue(-0.5))).toBe(StanceBucket.Left);
  });

  it("正常系: 中立帯より正側は Right（容認）", () => {
    expect(deriveBucket(new PositionValue(0.5))).toBe(StanceBucket.Right);
  });
});
