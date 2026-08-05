import { describe, expect, it } from "vitest";
import { BasicAuthGuard } from "../basicAuthGuard.ts";

/** `"user:pass"` を Basic ヘッダの形にする。 */
function header(credentials: string): string {
  return `Basic ${Buffer.from(credentials, "utf8").toString("base64")}`;
}

describe("BasicAuthGuard", () => {
  const guard = new BasicAuthGuard("admin:s3cret");

  it("正常系: 一致する資格情報を通す", () => {
    expect(guard.authorize(header("admin:s3cret"))).toBe(true);
    expect(guard.isConfigured()).toBe(true);
  });

  it("正常系: scheme の大文字小文字を区別しない（RFC 7617）", () => {
    expect(guard.authorize(header("admin:s3cret").replace("Basic", "basic"))).toBe(true);
  });

  it("異常系: 資格情報が違えば通さない", () => {
    expect(guard.authorize(header("admin:wrong"))).toBe(false);
    expect(guard.authorize(header("other:s3cret"))).toBe(false);
    // 長さ違いは timingSafeEqual に渡す前に落とす（投げずに false）。
    expect(guard.authorize(header("a:b"))).toBe(false);
  });

  it("異常系: ヘッダが無い・形式が違えば通さない", () => {
    expect(guard.authorize(null)).toBe(false);
    expect(guard.authorize(undefined)).toBe(false);
    expect(guard.authorize("")).toBe(false);
    expect(guard.authorize("Bearer abc")).toBe(false);
    expect(guard.authorize("Basic")).toBe(false);
    // base64 として壊れていても投げない（長さか内容で落ちる）。
    expect(guard.authorize("Basic !!!!")).toBe(false);
  });

  it("正常系: 資格情報が無ければ素通しする（ローカルで外すための逃げ道）", () => {
    // 通常は loadConfig が既定値を入れるのでここには来ない。`BASIC_AUTH=""` を明示したときだけ。
    const open = new BasicAuthGuard(null);
    expect(open.isConfigured()).toBe(false);
    expect(open.authorize(null)).toBe(true);
    expect(new BasicAuthGuard("").authorize(null)).toBe(true);
  });
});
