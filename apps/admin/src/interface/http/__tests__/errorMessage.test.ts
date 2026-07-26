import { describe, expect, it } from "vitest";
import { formatError } from "../errorMessage.ts";

describe("formatError", () => {
  it("正常系: 429（レート上限）は分かる案内に置き換える", () => {
    const err = Object.assign(new Error("429 rate_limit"), { status: 429 });
    const msg = formatError(err);
    expect(msg).toContain("レート上限");
    expect(msg).not.toContain("429 rate_limit");
  });

  it("正常系: 通常の Error はメッセージをそのまま出す", () => {
    expect(formatError(new Error("何かに失敗"))).toBe("何かに失敗");
  });
});
