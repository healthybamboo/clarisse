import { describe, expect, it } from "vitest";
import { extractOgImage } from "../ogImageFetcher.ts";

const BASE = "https://news.example.com/article/1";

describe("extractOgImage", () => {
  it("正常系: og:image を絶対 URL で取り出す", () => {
    const html = `<head><meta property="og:image" content="https://cdn.example.com/a.jpg"></head>`;
    expect(extractOgImage(html, BASE)).toBe("https://cdn.example.com/a.jpg");
  });

  it("正常系: 相対 URL は記事 URL を基準に絶対化する", () => {
    const html = `<meta property="og:image" content="/img/hero.png">`;
    expect(extractOgImage(html, BASE)).toBe("https://news.example.com/img/hero.png");
  });

  it("正常系: 属性順が逆（content→property）でも拾う", () => {
    const html = `<meta content="https://cdn.example.com/b.jpg" property="og:image">`;
    expect(extractOgImage(html, BASE)).toBe("https://cdn.example.com/b.jpg");
  });

  it("正常系: og:image が無ければ twitter:image にフォールバックする", () => {
    const html = `<meta name="twitter:image" content="https://cdn.example.com/tw.jpg">`;
    expect(extractOgImage(html, BASE)).toBe("https://cdn.example.com/tw.jpg");
  });

  it("異常系: 画像メタが無ければ null", () => {
    expect(extractOgImage("<head><title>no image</title></head>", BASE)).toBeNull();
  });

  it("異常系: http/https 以外のスキーム（javascript: 等）は弾く", () => {
    const html = `<meta property="og:image" content="javascript:alert(1)">`;
    expect(extractOgImage(html, BASE)).toBeNull();
  });
});
