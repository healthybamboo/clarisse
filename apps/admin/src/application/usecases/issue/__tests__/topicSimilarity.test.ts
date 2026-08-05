import { describe, expect, it } from "vitest";
import {
  isDuplicateOfAny,
  isDuplicateTopic,
  normalizeTopic,
  topicSimilarity,
} from "../topicSimilarity.ts";

describe("normalizeTopic", () => {
  it("正常系: 全角/半角・大小・記号・空白の違いを落とす", () => {
    expect(normalizeTopic("円、１ドル１６０円 突破！")).toBe(normalizeTopic("円1ドル160円突破"));
    expect(normalizeTopic("Japan Raises Rates")).toBe("japanraisesrates");
  });
});

describe("topicSimilarity", () => {
  it("正常系: 表記だけが違う同じ見出しは 1 になる", () => {
    expect(topicSimilarity("円、160円突破", "円 160円 突破")).toBe(1);
  });

  it("正常系: 無関係な見出しは 0 に近い", () => {
    expect(topicSimilarity("円、1ドル160円突破", "半導体大手が新工場を建設へ")).toBeLessThan(0.2);
  });

  it("異常系: 空文字は 0 を返す（比較材料が無い）", () => {
    expect(topicSimilarity("", "円、1ドル160円突破")).toBe(0);
    expect(topicSimilarity("！！", "円、1ドル160円突破")).toBe(0);
  });
});

describe("isDuplicateTopic", () => {
  it("正常系: 言い回しが違うだけの同じ出来事を重複とみなす", () => {
    expect(isDuplicateTopic("円、1ドル160円突破", "円が1ドル160円を突破")).toBe(true);
    expect(isDuplicateTopic("能登地震の復興予算が成立", "能登半島地震の復興予算案が可決")).toBe(
      true,
    );
    expect(isDuplicateTopic("Japan raises rates", "Bank of Japan raises interest rates")).toBe(
      true,
    );
  });

  it("異常系: 短い見出しの偶然の重なりを重複にしない", () => {
    // 「の話」「話題」しか共通していないのに、母数が小さいので割合は閾値を超えてしまう。
    expect(topicSimilarity("何かの話題", "別の話題")).toBeGreaterThan(0.55);
    expect(isDuplicateTopic("何かの話題", "別の話題")).toBe(false);
  });

  it("正常系: 短くても正規化して一致すれば重複とみなす", () => {
    expect(isDuplicateTopic("円安", "円安！")).toBe(true);
  });

  it("異常系: 同じ話題に触れていても別の出来事は重複にしない", () => {
    // 「利上げを決めた」と「利上げを受けて株価が下がった」は別の記事になる。
    expect(isDuplicateTopic("日銀、追加利上げを決定", "日銀の追加利上げ決定を受け株価下落")).toBe(
      false,
    );
    expect(isDuplicateTopic("AI規制法案が可決", "EUのAI規制法が発効")).toBe(false);
  });
});

describe("isDuplicateOfAny", () => {
  it("正常系: すでに採ったどれかと重なれば true", () => {
    const seen = ["半導体大手が新工場を建設へ", "円、1ドル160円突破"];
    expect(isDuplicateOfAny("円が1ドル160円を突破", seen)).toBe(true);
  });

  it("異常系: 何も採っていなければ常に false", () => {
    expect(isDuplicateOfAny("円、1ドル160円突破", [])).toBe(false);
  });
});
