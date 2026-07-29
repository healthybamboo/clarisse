import { describe, expect, it } from "vitest";
import { isRateLimitError } from "../rateLimit.ts";

/** SDK が投げるエラーを模した最小のオブジェクト（`status` と `name` を持つ）。 */
function sdkError(fields: { status?: number; name?: string; message?: string }): Error {
  const error = new Error(fields.message ?? "boom");
  if (fields.name !== undefined) error.name = fields.name;
  if (fields.status !== undefined) {
    Object.assign(error, { status: fields.status });
  }
  return error;
}

describe("isRateLimitError", () => {
  it("正常系: HTTP 429 をレート上限と判定する", () => {
    expect(isRateLimitError(sdkError({ status: 429 }))).toBe(true);
  });

  it("正常系: SDK の RateLimitError をレート上限と判定する", () => {
    expect(isRateLimitError(sdkError({ name: "RateLimitError" }))).toBe(true);
  });

  it("正常系: メッセージに rate limit を含むものをレート上限と判定する", () => {
    expect(isRateLimitError(new Error("Rate limit exceeded for this key"))).toBe(true);
    expect(isRateLimitError(new Error("429 Too Many Requests"))).toBe(true);
    expect(isRateLimitError(new Error("RESOURCE_EXHAUSTED: quota"))).toBe(true);
  });

  it("正常系: 文字列で投げられた上限メッセージも判定できる", () => {
    expect(isRateLimitError("quota exceeded")).toBe(true);
  });

  it("異常系: 認証エラー（401）は通常の失敗として扱う", () => {
    expect(isRateLimitError(sdkError({ status: 401, name: "AuthenticationError" }))).toBe(false);
  });

  it("異常系: サーバエラー（500）や素の例外は通常の失敗として扱う", () => {
    expect(isRateLimitError(sdkError({ status: 500 }))).toBe(false);
    expect(isRateLimitError(new Error("生成に失敗しました"))).toBe(false);
  });

  it("異常系: null・undefined・数値は判定材料が無いので false", () => {
    expect(isRateLimitError(null)).toBe(false);
    expect(isRateLimitError(undefined)).toBe(false);
    expect(isRateLimitError(429)).toBe(false);
  });
});
