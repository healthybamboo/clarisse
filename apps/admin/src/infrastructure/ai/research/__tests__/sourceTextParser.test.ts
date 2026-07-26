import { describe, expect, it } from "vitest";
import { parseSourcesFromText } from "../sourceTextParser.ts";

describe("parseSourcesFromText", () => {
  it("正常系: 番号付き Sources 行から URL と見出しを取り出す", () => {
    const text = [
      "Briefing prose here.",
      "",
      "Sources:",
      '[1] Reuters — "Bank raises rate" — https://reuters.com/a',
      '[2] Nikkei — "日銀が利上げ" — https://nikkei.com/b',
    ].join("\n");
    expect(parseSourcesFromText(text)).toEqual([
      { url: "https://reuters.com/a", title: "Bank raises rate" },
      { url: "https://nikkei.com/b", title: "日銀が利上げ" },
    ]);
  });

  it("正常系: 見出しが無ければ title は空文字", () => {
    expect(parseSourcesFromText("see https://example.com/x for details")).toEqual([
      { url: "https://example.com/x", title: "" },
    ]);
  });

  it("正常系: URL 末尾の句読点（行区切りの — や文末の .）を削る", () => {
    const text = 'A "Head" — https://example.com/p.\nB https://example.com/q—';
    expect(parseSourcesFromText(text)).toEqual([
      { url: "https://example.com/p", title: "Head" },
      { url: "https://example.com/q", title: "" },
    ]);
  });

  it("正常系: 同じ URL は初出だけ残す（重複排除）", () => {
    const text = "https://example.com/a\nagain https://example.com/a";
    expect(parseSourcesFromText(text)).toEqual([{ url: "https://example.com/a", title: "" }]);
  });

  it("異常系: URL が無ければ空配列", () => {
    expect(parseSourcesFromText("No links were found for this topic.")).toEqual([]);
  });
});
