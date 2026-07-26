import { Category, PublishStatus, Slug } from "@clarisse/domain";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IssueTrendsPage, type TrendItem } from "../IssueTrendsPage.tsx";

const category = new Category({
  id: "c1",
  slug: new Slug("econ"),
  name: { en: "Economy", ja: "経済" },
  colorToken: "cat-econ",
  status: PublishStatus.Published,
});

const items: TrendItem[] = [
  { issueId: "i-trend-1", headline: "円安が加速", summary: "日米金利差でドル高円安が進む。" },
];

describe("IssueTrendsPage", () => {
  it("正常系: 候補ごとに生成へ渡す薄いフォームを出す（主題は手入力しない）", () => {
    const html = renderToStaticMarkup(
      <IssueTrendsPage items={items} categories={[category]} causeCount={3} futureCount={3} />,
    );
    expect(html).toContain("円安が加速");
    expect(html).toContain("日米金利差");
    expect(html).toContain('action="/issues/generate"');
    expect(html).toContain('value="i-trend-1"');
    expect(html).toContain('name="topic"');
    expect(html).toContain('name="context"');
    expect(html).toContain('name="categoryId"');
    // 主題を編集者が打ち込む textarea は出さない（候補から選ぶだけ）。
    expect(html).not.toContain("<textarea");
  });

  it("正常系: 候補が無いときは取得し直しの案内を出す", () => {
    const html = renderToStaticMarkup(
      <IssueTrendsPage items={[]} categories={[category]} causeCount={3} futureCount={3} />,
    );
    expect(html).toContain("取得できませんでした");
    expect(html).not.toContain('action="/issues/generate"');
  });

  it("正常系: 失敗理由があれば表示する", () => {
    const html = renderToStaticMarkup(
      <IssueTrendsPage
        items={[]}
        categories={[category]}
        causeCount={3}
        futureCount={3}
        error="トレンド取得には Anthropic の API キーが必要です。"
      />,
    );
    expect(html).toContain("Anthropic");
  });
});
