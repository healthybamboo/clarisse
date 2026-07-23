import { describe, expect, it } from "vitest";
import { hasExplicitLocale, resolveLocale } from "../resolveLocale";

describe("resolveLocale", () => {
  it("正常系: ?lang の明示選択が最優先される", () => {
    expect(resolveLocale({ query: "en", cookie: "ja", acceptLanguage: "ja" })).toBe("en");
    expect(resolveLocale({ query: "ja", cookie: "en", acceptLanguage: "en" })).toBe("ja");
  });

  it("正常系: ?lang が無ければ cookie（記憶した選択）を使う", () => {
    expect(resolveLocale({ cookie: "ja", acceptLanguage: "en-US" })).toBe("ja");
  });

  it("正常系: query も cookie も無ければ Accept-Language で推定する（日本からは ja）", () => {
    expect(resolveLocale({ acceptLanguage: "ja-JP,ja;q=0.9,en;q=0.8" })).toBe("ja");
  });

  it("正常系: Accept-Language の q 値の重み順で最上位の対応言語を選ぶ", () => {
    // en の重みが ja より高いので en。
    expect(resolveLocale({ acceptLanguage: "fr;q=1.0,en;q=0.9,ja;q=0.7" })).toBe("en");
  });

  it("正常系: 手がかりが何も無ければ既定の en に落とす", () => {
    expect(resolveLocale({})).toBe("en");
    expect(resolveLocale({ query: null, cookie: null, acceptLanguage: null })).toBe("en");
  });

  it("異常系: 対応外の値（query/cookie）は無視して次の手がかりへ進む", () => {
    expect(resolveLocale({ query: "zh", cookie: "ko", acceptLanguage: "ja" })).toBe("ja");
    expect(resolveLocale({ query: "xx", acceptLanguage: "de" })).toBe("en");
  });

  it("正常系: hasExplicitLocale は対応ロケールの明示だけ true", () => {
    expect(hasExplicitLocale("ja")).toBe(true);
    expect(hasExplicitLocale("en")).toBe(true);
    expect(hasExplicitLocale("zh")).toBe(false);
    expect(hasExplicitLocale(null)).toBe(false);
  });
});
