import { describe, expect, it } from "vitest";
import { isBasicAuthorized } from "../basicAuth";

/** `"user:pass"` を Basic ヘッダ値へ変換する。 */
function header(userPass: string): string {
  return `Basic ${btoa(userPass)}`;
}

describe("isBasicAuthorized", () => {
  it("正常系: expected 未設定なら常に許可する（初期セットアップの素通し）", () => {
    expect(isBasicAuthorized(null, undefined)).toBe(true);
    expect(isBasicAuthorized(header("a:b"), undefined)).toBe(true);
  });

  it("正常系: expected が空文字なら常に許可する", () => {
    expect(isBasicAuthorized(null, "")).toBe(true);
  });

  it("正常系: 一致する user:pass を許可する", () => {
    expect(isBasicAuthorized(header("user:pass"), "user:pass")).toBe(true);
  });

  it("異常系: 認証必須なのに Authorization ヘッダが無ければ拒否する", () => {
    expect(isBasicAuthorized(null, "user:pass")).toBe(false);
  });

  it("異常系: user:pass が一致しなければ拒否する", () => {
    expect(isBasicAuthorized(header("user:nope"), "user:pass")).toBe(false);
  });

  it("異常系: Basic 以外のスキームは拒否する", () => {
    expect(isBasicAuthorized(`Bearer ${btoa("user:pass")}`, "user:pass")).toBe(false);
  });

  it("異常系: base64 として不正な資格情報は拒否する", () => {
    expect(isBasicAuthorized("Basic", "user:pass")).toBe(false);
  });
});
