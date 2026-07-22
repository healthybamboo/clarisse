import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { SECRET_KEY_BYTES, SecretBox } from "../secretBox.ts";

const key = randomBytes(SECRET_KEY_BYTES);
const box = new SecretBox(key);

describe("SecretBox", () => {
  it("正常系: 封緘した値を開封すると元に戻る", () => {
    const plaintext = "sk-ant-api03-abcdefghijklmnop";
    expect(box.open(box.seal(plaintext))).toBe(plaintext);
  });

  it("正常系: 同じ平文でも毎回違う暗号文になる（IV が毎回変わる）", () => {
    expect(box.seal("same")).not.toBe(box.seal("same"));
  });

  it("正常系: 封緘結果に平文が現れない", () => {
    const sealed = box.seal("super-secret-value");
    expect(sealed).not.toContain("super-secret-value");
    expect(sealed.startsWith("v1.")).toBe(true);
  });

  it("正常系: マルチバイト文字も往復できる", () => {
    const plaintext = "鍵-テスト-🔑";
    expect(box.open(box.seal(plaintext))).toBe(plaintext);
  });

  it("異常系: 別の鍵では開封できない", () => {
    const sealed = box.seal("secret");
    const other = new SecretBox(randomBytes(SECRET_KEY_BYTES));
    expect(() => other.open(sealed)).toThrow();
  });

  it("異常系: 暗号文を改ざんすると開封に失敗する（GCM の認証タグ）", () => {
    const sealed = box.seal("secret");
    const [version, iv, tag, body] = sealed.split(".");
    const flipped = Buffer.from(body, "base64url");
    flipped[0] ^= 0xff;
    const tampered = [version, iv, tag, flipped.toString("base64url")].join(".");
    expect(() => box.open(tampered)).toThrow();
  });

  it("異常系: 形式が壊れていれば開封しない", () => {
    expect(() => box.open("not-sealed")).toThrow(/malformed/);
    expect(() => box.open("v2.a.b.c")).toThrow(/malformed/);
  });

  it("異常系: 鍵長が 32 バイトでなければ構築を拒否する", () => {
    expect(() => new SecretBox(randomBytes(16))).toThrow(/32 bytes/);
  });

  it("正常系: 同じ鍵かどうかを判定できる", () => {
    expect(box.hasSameKey(key)).toBe(true);
    expect(box.hasSameKey(randomBytes(SECRET_KEY_BYTES))).toBe(false);
    expect(box.hasSameKey(randomBytes(16))).toBe(false);
  });
});
