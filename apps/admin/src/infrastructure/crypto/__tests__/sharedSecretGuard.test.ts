import { describe, expect, it } from "vitest";
import { SharedSecretGuard } from "../sharedSecretGuard.ts";

describe("SharedSecretGuard", () => {
  it("正常系: 共有シークレットが一致すれば通す", () => {
    const guard = new SharedSecretGuard("s3cret-token");

    expect(guard.isConfigured()).toBe(true);
    expect(guard.authorize("s3cret-token")).toBe(true);
  });

  it("異常系: 値が違えば通さない", () => {
    const guard = new SharedSecretGuard("s3cret-token");

    expect(guard.authorize("wrong-token")).toBe(false);
  });

  it("異常系: 長さが違っても例外にせず false を返す", () => {
    const guard = new SharedSecretGuard("s3cret-token");

    expect(() => guard.authorize("short")).not.toThrow();
    expect(guard.authorize("short")).toBe(false);
  });

  it("異常系: 提示が無ければ通さない", () => {
    const guard = new SharedSecretGuard("s3cret-token");

    expect(guard.authorize(null)).toBe(false);
    expect(guard.authorize(undefined)).toBe(false);
  });

  it("異常系: 共有シークレット未設定なら誰も通さない（素通しにしない）", () => {
    const guard = new SharedSecretGuard(null);

    expect(guard.isConfigured()).toBe(false);
    expect(guard.authorize("")).toBe(false);
    expect(guard.authorize("anything")).toBe(false);
  });

  it("異常系: 空文字の設定は未設定として扱う", () => {
    const guard = new SharedSecretGuard("");

    expect(guard.isConfigured()).toBe(false);
    expect(guard.authorize("")).toBe(false);
  });
});
