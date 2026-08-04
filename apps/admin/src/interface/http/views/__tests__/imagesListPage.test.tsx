import { ImageProvenance, PublishStatus } from "@clarisse/domain";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { HeroImageEntry } from "../../../../application/usecases/issue/heroImageEntry.ts";
import { ImagesListPage } from "../ImagesListPage.tsx";

function entry(overrides: Partial<HeroImageEntry> = {}): HeroImageEntry {
  return {
    issueId: "i1",
    issueTitle: { en: "Yen 160", ja: "円、1ドル160円突破" },
    issueStatus: PublishStatus.Published,
    url: "https://img.example/hero/i1/abc.png",
    provenance: null,
    ...overrides,
  };
}

describe("ImagesListPage", () => {
  it("正常系: 紐づくニュースと保持先 URL を並べる", () => {
    const html = renderToStaticMarkup(<ImagesListPage entries={[entry()]} />);

    expect(html).toContain("円、1ドル160円突破");
    expect(html).toContain("https://img.example/hero/i1/abc.png");
    expect(html).toContain('href="/issues/i1/edit?tab=meta"');
  });

  it("正常系: 画像そのものは読み込ませない（一覧でリクエストを増やさない）", () => {
    // 確認したいのは紐づきと保持先。行数ぶんの画像取得はその目的に対して代償が大きすぎる。
    const html = renderToStaticMarkup(
      <ImagesListPage entries={[entry(), entry({ issueId: "i2" })]} />,
    );

    expect(html).not.toContain("<img");
  });

  it("正常系: AI 生成の画像はそれと分かる", () => {
    const html = renderToStaticMarkup(
      <ImagesListPage entries={[entry({ provenance: ImageProvenance.AiGenerated })]} />,
    );

    expect(html).toContain("AI生成");
    expect(html).toContain("AI 生成 1 件");
  });

  it("正常系: 下書きの記事に付いている画像も状態が分かる", () => {
    const html = renderToStaticMarkup(
      <ImagesListPage entries={[entry({ issueStatus: PublishStatus.Draft })]} />,
    );

    expect(html).toContain("下書き");
  });

  it("正常系: 1 件も無ければ空表示で成り立つ", () => {
    const html = renderToStaticMarkup(<ImagesListPage entries={[]} />);

    expect(html).toContain("画像が設定された記事はまだありません");
  });
});
