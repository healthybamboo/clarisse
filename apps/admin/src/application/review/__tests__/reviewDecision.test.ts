import { describe, expect, it } from "vitest";
import { type ReviewCheck, ReviewVerdict } from "../articleReview.ts";
import { decideVerdict, scoreFromChecksOnly } from "../reviewDecision.ts";

function check(overrides: Partial<ReviewCheck> = {}): ReviewCheck {
  return { key: "k", label: "l", passed: true, fatal: false, detail: null, ...overrides };
}

describe("decideVerdict", () => {
  it("正常系: 致命的な欠陥が無く合格点に届けば合格", () => {
    expect(decideVerdict([check()], 85, 80)).toBe(ReviewVerdict.Passed);
  });

  it("正常系: 合格点ちょうどは合格にする", () => {
    expect(decideVerdict([check()], 80, 80)).toBe(ReviewVerdict.Passed);
  });

  it("正常系: 合格点に届かなければ保留", () => {
    expect(decideVerdict([check()], 79, 80)).toBe(ReviewVerdict.Held);
  });

  it("異常系: 致命的な欠陥があれば満点でも保留にする", () => {
    // 出典が無い・リンクが切れている記事を、文章の良さで通してはいけない。
    const checks = [check({ fatal: true, passed: false })];

    expect(decideVerdict(checks, 100, 80)).toBe(ReviewVerdict.Held);
  });

  it("正常系: 致命的でない項目に落ちていても点数が足りれば合格", () => {
    const checks = [check({ fatal: false, passed: false })];

    expect(decideVerdict(checks, 90, 80)).toBe(ReviewVerdict.Passed);
  });
});

describe("scoreFromChecksOnly", () => {
  it("正常系: 満たした項目の割合を点数にする", () => {
    expect(scoreFromChecksOnly([check(), check(), check({ passed: false }), check()])).toBe(75);
  });

  it("正常系: 全項目を満たせば 100", () => {
    expect(scoreFromChecksOnly([check(), check()])).toBe(100);
  });

  it("異常系: 項目が無ければ 0（通してしまわない）", () => {
    expect(scoreFromChecksOnly([])).toBe(0);
  });
});
