import { describe, expect, it } from "vitest";
import { buildHeroImagePrompt } from "../heroImagePrompt.ts";

describe("buildHeroImagePrompt", () => {
  it("正常系: 指示文・見出し・リード文をこの順で 1 本にする", () => {
    // 文面は運用が決めたもの。勝手に足したり言い換えたりすると出来上がる絵が変わる。
    const prompt = buildHeroImagePrompt(
      { en: "Yen hits 160", ja: "円、1ドル160円突破" },
      { en: "lead", ja: "日米金利差でドル高円安が進んだ。" },
    );

    expect(prompt).toBe(
      "次のニュースのヘッダー画像を生成してください文字は含めないような画像を生成すること\n" +
        "円、1ドル160円突破\n" +
        "日米金利差でドル高円安が進んだ。",
    );
  });

  it("正常系: 日本語の面を使う", () => {
    const prompt = buildHeroImagePrompt(
      { en: "English title", ja: "日本語の見出し" },
      { en: "English lead", ja: "日本語のリード" },
    );

    expect(prompt).toContain("日本語の見出し");
    expect(prompt).not.toContain("English title");
  });

  it("異常系: 日本語が空でも指示文だけは崩さない", () => {
    // 空でも生成は試みる（画像が無いより、主題の薄い画像がある方がまだ運用できる）。
    const prompt = buildHeroImagePrompt({ en: "en", ja: "" }, { en: "en", ja: "" });

    expect(prompt.startsWith("次のニュースのヘッダー画像を生成してください")).toBe(true);
  });
});
