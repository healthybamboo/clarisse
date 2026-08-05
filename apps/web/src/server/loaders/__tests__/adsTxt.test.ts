import { describe, expect, it } from "vitest";
import { renderAdsTxt } from "../adsTxt";

describe("renderAdsTxt", () => {
  it("正常系: 発行元 ID から DIRECT の 1 行を作る", () => {
    expect(renderAdsTxt("ca-pub-1234567890123456")).toBe(
      "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n",
    );
  });

  it("正常系: `ca-` を外して書く（付けたままだと宣言が無効になる）", () => {
    expect(renderAdsTxt("ca-pub-999")).toContain(" pub-999,");
    expect(renderAdsTxt("ca-pub-999")).not.toContain("ca-pub-999");
  });

  it("正常系: 前後の空白を落とす（env の余分な改行で宣言を壊さない）", () => {
    expect(renderAdsTxt("  ca-pub-999  ")).toBe("google.com, pub-999, DIRECT, f08c47fec0942fa0\n");
  });

  it("異常系: 未設定なら空を返す（404 にせず「宣言なし」を返す）", () => {
    expect(renderAdsTxt(null)).toBe("");
    expect(renderAdsTxt("")).toBe("");
    expect(renderAdsTxt("   ")).toBe("");
  });
});
