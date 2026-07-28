import { Slug } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { deriveIssueSlug, uniqueIssueSlug } from "../issueSlugFromEvent.ts";

describe("deriveIssueSlug", () => {
  it("正常系: 英語見出しから英小文字・ハイフンの slug を作る", () => {
    expect(deriveIssueSlug({ en: "Yen hits 160", ja: "円が160円" }, "e1")).toBe("yen-hits-160");
  });

  it("正常系: 記号・連続空白は 1 本のハイフンに畳み、前後は落とす", () => {
    expect(deriveIssueSlug({ en: "  BOJ:  rate — decision! ", ja: "" }, "e1")).toBe(
      "boj-rate-decision",
    );
  });

  it("正常系: 英語見出しが無ければ事象 ID から `event-…` を作る", () => {
    expect(deriveIssueSlug({ en: "", ja: "円が160円" }, "AB-12")).toBe("event-ab-12");
  });

  it("正常系: 作った slug は必ず Slug の許可形を満たす", () => {
    const candidates = [
      { en: "Yen hits 160", ja: "" },
      { en: "///", ja: "日本語だけ" },
      { en: "A".repeat(200), ja: "" },
      { en: "", ja: "" },
    ];
    for (const title of candidates) {
      expect(Slug.of(deriveIssueSlug(title, "9f2c-11")).isValid()).toBe(true);
    }
  });

  it("正常系: 長すぎる見出しは切り詰め、末尾にハイフンを残さない", () => {
    const slug = deriveIssueSlug({ en: `${"ab ".repeat(40)}`, ja: "" }, "e1");
    expect(slug.length).toBeLessThanOrEqual(64);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("uniqueIssueSlug", () => {
  it("正常系: 空いていればそのまま返す", () => {
    expect(uniqueIssueSlug("yen-160", ["other"])).toBe("yen-160");
  });

  it("正常系: 衝突したら連番を足して避ける", () => {
    expect(uniqueIssueSlug("yen-160", ["yen-160"])).toBe("yen-160-2");
    expect(uniqueIssueSlug("yen-160", ["yen-160", "yen-160-2"])).toBe("yen-160-3");
  });
});
