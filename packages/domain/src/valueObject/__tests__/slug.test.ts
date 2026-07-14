import { describe, expect, it } from "vitest";
import { InvalidSlugError, isValidSlug, slug } from "../slug";

describe("slug", () => {
  it("正常系: 英小文字・数字・ハイフン区切りを Slug として受理する", () => {
    expect(slug("yen-160")).toBe("yen-160");
    expect(slug("news")).toBe("news");
    expect(slug("a1")).toBe("a1");
  });

  it("異常系: 大文字を含む slug を弾く", () => {
    expect(() => slug("Yen")).toThrow(InvalidSlugError);
  });

  it("異常系: 先頭/末尾ハイフン・連続ハイフンを弾く", () => {
    expect(() => slug("-yen")).toThrow(InvalidSlugError);
    expect(() => slug("yen-")).toThrow(InvalidSlugError);
    expect(() => slug("yen--160")).toThrow(InvalidSlugError);
  });

  it("異常系: 空文字・空白・記号を弾く", () => {
    expect(() => slug("")).toThrow(InvalidSlugError);
    expect(() => slug("yen 160")).toThrow(InvalidSlugError);
    expect(() => slug("yen_160")).toThrow(InvalidSlugError);
  });

  it("異常系: InvalidSlugError は受理できなかった値を保持する", () => {
    try {
      slug("Bad Slug");
      expect.unreachable("slug() は例外を投げるべき");
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidSlugError);
      expect((error as InvalidSlugError).value).toBe("Bad Slug");
    }
  });
});

describe("isValidSlug", () => {
  it("正常系: 妥当な slug に true、不正な slug に false を返す", () => {
    expect(isValidSlug("technology")).toBe(true);
    expect(isValidSlug("Technology")).toBe(false);
    expect(isValidSlug("")).toBe(false);
  });
});
