import { describe, expect, it } from "vitest";
import { InvalidSourceError } from "../../../errors";
import { Source } from "../source";

const valid = {
  outlet: "Reuters",
  title: "Yen falls to 160 against dollar",
  url: "https://www.reuters.com/markets/currencies/yen-160",
  note: { en: "Reports the yen breached 160.", ja: "円が160円を突破と報道。" },
};

describe("Source", () => {
  it("正常系: 媒体名・見出し・URL・要点(EN)が揃えば妥当", () => {
    expect(new Source(valid).isValid()).toBe(true);
  });

  it("正常系: of() は妥当な出典を返す", () => {
    const s = Source.of(valid);
    expect(s.outlet).toBe("Reuters");
    expect(s.note.ja).toBe("円が160円を突破と報道。");
  });

  it("異常系: 媒体名が空なら不正", () => {
    expect(new Source({ ...valid, outlet: "" }).isValid()).toBe(false);
  });

  it("異常系: 見出しが空なら不正", () => {
    expect(new Source({ ...valid, title: "" }).isValid()).toBe(false);
  });

  it("異常系: 要点(EN)が空なら不正", () => {
    expect(new Source({ ...valid, note: { en: "", ja: "あり" } }).isValid()).toBe(false);
  });

  it("異常系: URL が http/https でなければ不正", () => {
    expect(new Source({ ...valid, url: "ftp://example.com/a" }).isValid()).toBe(false);
    expect(new Source({ ...valid, url: "not a url" }).isValid()).toBe(false);
    expect(new Source({ ...valid, url: "javascript:alert(1)" }).isValid()).toBe(false);
  });

  it("異常系: of() は不正な出典で InvalidSourceError を送出する", () => {
    expect(() => Source.of({ ...valid, url: "nope" })).toThrow(InvalidSourceError);
  });

  it("正常系: 同じ値どうしは equals で等価", () => {
    expect(new Source(valid).equals(new Source(valid))).toBe(true);
    expect(new Source(valid).equals(new Source({ ...valid, outlet: "AP" }))).toBe(false);
  });
});
