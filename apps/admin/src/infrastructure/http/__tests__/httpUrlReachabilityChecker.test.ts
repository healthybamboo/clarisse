import { describe, expect, it } from "vitest";
import { HttpUrlReachabilityChecker, isBrokenStatus } from "../httpUrlReachabilityChecker.ts";

describe("isBrokenStatus", () => {
  it("正常系: 404/410 は壊れたリンク", () => {
    expect(isBrokenStatus(404)).toBe(true);
    expect(isBrokenStatus(410)).toBe(true);
  });

  it("正常系: 2xx/3xx は壊れていない", () => {
    for (const status of [200, 206, 301, 302, 308]) {
      expect(isBrokenStatus(status)).toBe(false);
    }
  });

  it("正常系: ボット遮断/ペイウォール（401/403/405/429）は壊れ扱いにしない", () => {
    for (const status of [401, 403, 405, 429]) {
      expect(isBrokenStatus(status)).toBe(false);
    }
  });

  it("正常系: 5xx（サーバ側の一時障害）は壊れ扱いにしない", () => {
    for (const status of [500, 502, 503]) {
      expect(isBrokenStatus(status)).toBe(false);
    }
  });
});

describe("HttpUrlReachabilityChecker.isReachable", () => {
  const checker = new HttpUrlReachabilityChecker();

  it("異常系: URL として不正な文字列は到達不可", async () => {
    expect(await checker.isReachable("not a url")).toBe(false);
  });

  it("異常系: http(s) 以外のスキームは到達不可", async () => {
    expect(await checker.isReachable("ftp://example.com/x")).toBe(false);
    expect(await checker.isReachable("javascript:alert(1)")).toBe(false);
  });
});
