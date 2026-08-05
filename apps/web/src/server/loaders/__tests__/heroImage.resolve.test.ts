import { describe, expect, it } from "vitest";
import { resolveHeroImageUrl } from "../heroImage.resolve";

describe("resolveHeroImageUrl", () => {
  it("正常系: 出所が無い画像（自前入稿・AI 生成）はそのまま出す", () => {
    expect(resolveHeroImageUrl("https://img.example.com/a.webp", null, null)).toBe(
      "https://img.example.com/a.webp",
    );
  });

  it("異常系: 出所が入った借り物の画像は出さない", () => {
    expect(
      resolveHeroImageUrl(
        "https://img.example.com/a.webp",
        "Reuters",
        "https://www.reuters.com/markets/yen",
      ),
    ).toBeNull();
  });

  it("異常系: 出所が片側だけの中途半端な行も借り物として落とす", () => {
    const url = "https://img.example.com/a.webp";
    expect(resolveHeroImageUrl(url, "Reuters", null)).toBeNull();
    expect(resolveHeroImageUrl(url, null, "https://www.reuters.com/markets/yen")).toBeNull();
  });

  it("異常系: 画像が無ければ null", () => {
    expect(resolveHeroImageUrl(null, null, null)).toBeNull();
    expect(resolveHeroImageUrl("   ", null, null)).toBeNull();
  });

  it("正常系: 空白だけの出所は借用の目印にしない", () => {
    expect(resolveHeroImageUrl("https://img.example.com/a.webp", "  ", "  ")).toBe(
      "https://img.example.com/a.webp",
    );
  });
});
