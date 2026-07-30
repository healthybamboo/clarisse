import { describe, expect, it } from "vitest";
import { resolveImageCredit } from "../imageCredit.resolve";

describe("resolveImageCredit", () => {
  it("正常系: 媒体名と記事 URL がそろっていれば出所として返す", () => {
    expect(resolveImageCredit("Reuters", "https://reuters.com/a")).toEqual({
      outlet: "Reuters",
      url: "https://reuters.com/a",
    });
  });

  it("正常系: 自前入稿（両方 null）はクレジットなし", () => {
    expect(resolveImageCredit(null, null)).toBeNull();
  });

  it("異常系: 媒体名だけでは出せない（遷移先が無い）", () => {
    expect(resolveImageCredit("Reuters", null)).toBeNull();
  });

  it("異常系: URL だけでは出せない（誰の画像か分からない）", () => {
    expect(resolveImageCredit(null, "https://reuters.com/a")).toBeNull();
  });

  it("異常系: 空文字が入っていても出さない", () => {
    expect(resolveImageCredit("", "https://reuters.com/a")).toBeNull();
    expect(resolveImageCredit("Reuters", "   ")).toBeNull();
  });
});
