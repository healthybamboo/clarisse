import { describe, expect, it } from "vitest";
import { InvalidImageCreditError } from "../../../errors";
import { ImageCredit } from "../imageCredit";

describe("ImageCredit", () => {
  it("正常系: 媒体名と http(s) の記事 URL を持てば妥当", () => {
    expect(new ImageCredit({ outlet: "Reuters", url: "https://reuters.com/a" }).isValid()).toBe(
      true,
    );
  });

  it("異常系: 媒体名が空なら不正（誰の画像か示せない）", () => {
    expect(new ImageCredit({ outlet: "", url: "https://reuters.com/a" }).isValid()).toBe(false);
  });

  it("異常系: 記事 URL が http(s) でなければ不正（遷移先にならない）", () => {
    expect(new ImageCredit({ outlet: "Reuters", url: "javascript:alert(1)" }).isValid()).toBe(
      false,
    );
    expect(new ImageCredit({ outlet: "Reuters", url: "reuters.com/a" }).isValid()).toBe(false);
  });

  it("正常系: of は検証済みの値を返す", () => {
    const credit = ImageCredit.of({ outlet: "Reuters", url: "https://reuters.com/a" });

    expect(credit.outlet).toBe("Reuters");
    expect(credit.url).toBe("https://reuters.com/a");
  });

  it("異常系: of は不正な入力を送出して弾く", () => {
    expect(() => ImageCredit.of({ outlet: "", url: "https://reuters.com/a" })).toThrow(
      InvalidImageCreditError,
    );
  });
});
