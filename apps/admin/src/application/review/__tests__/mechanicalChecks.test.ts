import { describe, expect, it } from "vitest";
import {
  describeFailedChecks,
  hasFatalFailure,
  type ReviewSubject,
  runMechanicalChecks,
} from "../mechanicalChecks.ts";

function subject(overrides: Partial<ReviewSubject> = {}): ReviewSubject {
  return {
    sourceCount: 4,
    brokenSourceCount: 0,
    causeCount: 3,
    futureCount: 2,
    focalDescriptionLength: 80,
    stanceCount: 3,
    ...overrides,
  };
}

function check(checks: ReturnType<typeof runMechanicalChecks>, key: string) {
  const found = checks.find((c) => c.key === key);
  if (!found) throw new Error(`check not found: ${key}`);
  return found;
}

describe("runMechanicalChecks", () => {
  it("正常系: 条件を満たす記事は全項目に通る", () => {
    const checks = runMechanicalChecks(subject());

    expect(checks.every((c) => c.passed)).toBe(true);
    expect(hasFatalFailure(checks)).toBe(false);
  });

  it("異常系: 出典が 1 件も無ければ致命的に落とす", () => {
    const checks = runMechanicalChecks(subject({ sourceCount: 0 }));

    expect(check(checks, "sources").passed).toBe(false);
    expect(hasFatalFailure(checks)).toBe(true);
  });

  it("異常系: リンク切れの出典があれば致命的に落とす", () => {
    // 読めば分かる欠陥なので、AI の採点に委ねずここで確実に落とす。
    const checks = runMechanicalChecks(subject({ brokenSourceCount: 1 }));

    expect(check(checks, "brokenSources").passed).toBe(false);
    expect(check(checks, "brokenSources").detail).toContain("1 件");
    expect(hasFatalFailure(checks)).toBe(true);
  });

  it("異常系: 立場が 1 件では対比にならないので致命的に落とす", () => {
    const checks = runMechanicalChecks(subject({ stanceCount: 1 }));

    expect(check(checks, "stances").passed).toBe(false);
    expect(hasFatalFailure(checks)).toBe(true);
  });

  it("異常系: 中心の説明が空なら致命的に落とす", () => {
    const checks = runMechanicalChecks(subject({ focalDescriptionLength: 0 }));

    expect(check(checks, "focalDescription").passed).toBe(false);
    expect(hasFatalFailure(checks)).toBe(true);
  });

  it("正常系: 原因が少ないのは指摘するが致命的にはしない", () => {
    // 直せば通る程度の不足で記事を止めない（点数へは効く）。
    const checks = runMechanicalChecks(subject({ causeCount: 1 }));

    expect(check(checks, "causes").passed).toBe(false);
    expect(check(checks, "causes").fatal).toBe(false);
    expect(hasFatalFailure(checks)).toBe(false);
  });

  it("正常系: 未来が無いのは指摘するが致命的にはしない", () => {
    const checks = runMechanicalChecks(subject({ futureCount: 0 }));

    expect(check(checks, "futures").passed).toBe(false);
    expect(hasFatalFailure(checks)).toBe(false);
  });
});

describe("describeFailedChecks", () => {
  it("正常系: 落ちた項目だけを理由つきで並べる", () => {
    const notes = describeFailedChecks(
      runMechanicalChecks(subject({ sourceCount: 0, causeCount: 1 })),
    );

    expect(notes).toContain("出典がある");
    expect(notes).toContain("原因が複数ある");
    expect(notes).not.toContain("意見マップ"); // 満たしている項目は出さない
  });

  it("正常系: すべて満たしていれば空文字", () => {
    expect(describeFailedChecks(runMechanicalChecks(subject()))).toBe("");
  });
});
