import { describe, expect, it } from "vitest";
import { parseSourceCommands } from "../issueEditorInput.schema.ts";

describe("parseSourceCommands", () => {
  it("正常系: URL のあるスロットだけを出典コマンドに畳む", () => {
    const sources = parseSourceCommands({
      source0Outlet: "Reuters",
      source0Url: "https://reuters.com/a",
      source0Title: "Yen 160",
      source0NoteJa: "160円を超えた。",
      source0NoteEn: "It crossed 160.",
      // URL 空のスロットは捨てる
      source1Outlet: "Nikkei",
      source1Url: "",
      source1Title: "書きかけ",
    });
    expect(sources).toEqual([
      {
        outlet: "Reuters",
        title: "Yen 160",
        url: "https://reuters.com/a",
        note: { en: "It crossed 160.", ja: "160円を超えた。" },
      },
    ]);
  });

  it("正常系: 飛び番でも URL のある全スロットを拾い、前後空白を除く", () => {
    const sources = parseSourceCommands({
      source0Url: "  https://a.com/1  ",
      source0Outlet: " AP ",
      source0Title: "T1",
      source0NoteEn: "n1",
      source2Url: "https://b.com/2",
      source2Outlet: "BBC",
      source2Title: "T2",
      source2NoteEn: "n2",
    });
    expect(sources.map((s) => s.url)).toEqual(["https://a.com/1", "https://b.com/2"]);
    expect(sources[0].outlet).toBe("AP");
  });

  it("正常系: 出典スロットが無ければ空配列", () => {
    expect(parseSourceCommands({ titleJa: "見出し" })).toEqual([]);
  });

  it("正常系: File 値（想定外）は空文字として扱い無視する", () => {
    const file = new File(["x"], "x.txt");
    expect(parseSourceCommands({ source0Url: file })).toEqual([]);
  });
});
