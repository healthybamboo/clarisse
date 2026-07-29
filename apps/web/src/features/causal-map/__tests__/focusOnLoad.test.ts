import { describe, expect, it } from "vitest";
import { shouldFocusOnLoad } from "../focusOnLoad";

describe("shouldFocusOnLoad", () => {
  it("正常系: 通常の遷移で先頭に居るなら中心へ寄せる", () => {
    expect(shouldFocusOnLoad({ hash: "", scrollY: 0, navigationType: "navigate" })).toBe(true);
  });

  it("正常系: 再読み込みでも先頭に居るなら中心へ寄せる", () => {
    expect(shouldFocusOnLoad({ hash: "", scrollY: 0, navigationType: "reload" })).toBe(true);
  });

  it("異常系: アンカー指定があるときは読者の着地点を優先して寄せない", () => {
    expect(shouldFocusOnLoad({ hash: "#sources", scrollY: 0, navigationType: "navigate" })).toBe(
      false,
    );
  });

  it("異常系: すでにスクロールされているなら寄せない", () => {
    expect(shouldFocusOnLoad({ hash: "", scrollY: 240, navigationType: "navigate" })).toBe(false);
  });

  it("異常系: 戻る/進むはブラウザの位置復元に任せて寄せない", () => {
    expect(shouldFocusOnLoad({ hash: "", scrollY: 0, navigationType: "back_forward" })).toBe(false);
  });
});
