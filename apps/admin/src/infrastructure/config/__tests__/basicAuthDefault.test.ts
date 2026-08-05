import { describe, expect, it } from "vitest";
import { BasicAuthGuard } from "../../crypto/basicAuthGuard.ts";
import { DEFAULT_ADMIN_BASIC_AUTH } from "../loadConfig.ts";

describe("DEFAULT_ADMIN_BASIC_AUTH", () => {
  it("正常系: README に載せている資格情報と一致する", () => {
    // README を読んで入力した人が入れないと、既定値を置いた意味が無い。
    expect(DEFAULT_ADMIN_BASIC_AUTH).toBe("montag:burning-bright-451");
  });

  it("正常系: 既定値でそのまま認証を通せる", () => {
    const guard = new BasicAuthGuard(DEFAULT_ADMIN_BASIC_AUTH);
    const header = `Basic ${Buffer.from("montag:burning-bright-451", "utf8").toString("base64")}`;

    expect(guard.isConfigured()).toBe(true);
    expect(guard.authorize(header)).toBe(true);
  });
});
