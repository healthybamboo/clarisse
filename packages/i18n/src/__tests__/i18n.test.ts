import { describe, expect, it } from "vitest";
import { type I18nText, packI18n, t } from "../i18n";

describe("t", () => {
  it("resolves an I18nText object to the requested locale", () => {
    const text: I18nText = { en: "Yen", ja: "円" };
    expect(t(text, "ja")).toBe("円");
    expect(t(text, "en")).toBe("Yen");
  });

  it("resolves a raw D1 JSON string", () => {
    expect(t('{"en":"Yen","ja":"円"}', "ja")).toBe("円");
  });

  it("falls back to en, then the first available value", () => {
    expect(t({ ja: "円" } as unknown, "en")).toBe("円");
  });

  it("returns empty string for null/undefined/unparseable", () => {
    expect(t(null)).toBe("");
    expect(t(undefined)).toBe("");
  });

  it("returns a plain non-JSON string as-is", () => {
    expect(t("plain")).toBe("plain");
  });
});

describe("packI18n", () => {
  it("packs into {en,ja} JSON with a stable key order", () => {
    expect(packI18n({ en: "Yen", ja: "円" })).toBe('{"en":"Yen","ja":"円"}');
  });
});
