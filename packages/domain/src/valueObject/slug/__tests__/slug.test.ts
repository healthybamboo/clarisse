import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../../../kernel";
import { InvalidSlugError } from "../invalidSlugError";
import { Slug } from "../slug";

describe("Slug", () => {
  it("正常系: 許可形の値は isValid が true", () => {
    expect(new Slug("yen-160").isValid()).toBe(true);
    expect(new Slug("news").isValid()).toBe(true);
    expect(new Slug("a1").isValid()).toBe(true);
  });

  it("異常系: 大文字・空白・記号・空文字は isValid が false", () => {
    expect(new Slug("Yen").isValid()).toBe(false);
    expect(new Slug("yen 160").isValid()).toBe(false);
    expect(new Slug("yen_160").isValid()).toBe(false);
    expect(new Slug("").isValid()).toBe(false);
  });

  it("異常系: 先頭/末尾ハイフン・連続ハイフンは isValid が false", () => {
    expect(new Slug("-yen").isValid()).toBe(false);
    expect(new Slug("yen-").isValid()).toBe(false);
    expect(new Slug("yen--160").isValid()).toBe(false);
  });

  it("正常系: value と toString で生の文字列を返す", () => {
    const slug = new Slug("technology");
    expect(slug.value).toBe("technology");
    expect(slug.toString()).toBe("technology");
  });

  it("正常系: equals は同一クラスかつ同値のときだけ true", () => {
    expect(new Slug("news").equals(new Slug("news"))).toBe(true);
    expect(new Slug("news").equals(new Slug("sports"))).toBe(false);
  });
});

describe("Slug.of", () => {
  it("正常系: 妥当な値は検証済み Slug を返す", () => {
    expect(Slug.of("world").value).toBe("world");
  });

  it("異常系: 不正な値は InvalidSlugError を送出する", () => {
    expect(() => Slug.of("Bad Slug")).toThrow(InvalidSlugError);
  });

  it("異常系: InvalidSlugError は InvalidValueError を継承し、入力値を保持する", () => {
    try {
      Slug.of("Bad Slug");
      expect.unreachable("Slug.of は例外を投げるべき");
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidValueError);
      expect((error as InvalidSlugError).value).toBe("Bad Slug");
    }
  });
});
