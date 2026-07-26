import { describe, expect, it } from "vitest";
import { formatError } from "../errorMessage.ts";

describe("formatError", () => {
  it("正常系: 429（レート上限）は分かる案内に置き換える", () => {
    const err = Object.assign(new Error("429 rate_limit"), { status: 429 });
    const msg = formatError(err);
    expect(msg).toContain("レート上限");
    expect(msg).not.toContain("429 rate_limit");
  });

  it("正常系: retry-after ヘッダ（Headers）があれば待ち秒数を出す", () => {
    const err = Object.assign(new Error("429"), {
      status: 429,
      headers: new Headers({ "retry-after": "30" }),
    });
    expect(formatError(err)).toContain("約 30 秒後");
  });

  it("正常系: retry-after ヘッダ（プレーンなオブジェクト）でも待ち秒数を出す", () => {
    const err = Object.assign(new Error("429"), {
      status: 429,
      headers: { "retry-after": "12" },
    });
    expect(formatError(err)).toContain("約 12 秒後");
  });

  it("正常系: request_id と rate-limit ヘッダを診断行に出す", () => {
    const err = Object.assign(new Error("429"), {
      status: 429,
      request_id: "req_abc",
      headers: new Headers({
        "retry-after": "5",
        "anthropic-ratelimit-requests-remaining": "0",
      }),
    });
    const msg = formatError(err);
    expect(msg).toContain("request_id=req_abc");
    expect(msg).toContain("anthropic-ratelimit-requests-remaining=0");
  });

  it("正常系: ヘッダ無しの 429 は「標準 API 枠でない疑い」と診断に出す", () => {
    const err = Object.assign(new Error("429"), { status: 429 });
    expect(formatError(err)).toContain("標準 API 枠の 429 ではない疑い");
  });

  it("正常系: 通常の Error はメッセージをそのまま出す", () => {
    expect(formatError(new Error("何かに失敗"))).toBe("何かに失敗");
  });
});
