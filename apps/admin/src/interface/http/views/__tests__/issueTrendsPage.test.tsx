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
  { issueId: "i-trend-2", headline: "AI 規制強化", summary: "各国が生成 AI の規制を進める。" },
];

describe("IssueTrendsPage", () => {
  it("正常系: 全候補を 1 つのまとめ生成フォームに収め、候補ごとにチェックと hidden を出す", () => {
    const html = renderToStaticMarkup(
      <IssueTrendsPage items={items} categories={[category]} causeCount={3} futureCount={3} />,
    );
    expect(html).toContain("円安が加速");
    expect(html).toContain("AI 規制強化");
    // まとめ生成の 1 フォーム。単発の /issues/generate ではない。
    expect(html).toContain('action="/issues/generate-batch"');
    expect(html).not.toContain('action="/issues/generate"');
    // 候補ごとに選択チェックと id ごとの hidden・カテゴリ select。
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('name="selected"');
    expect(html).toContain('value="i-trend-1"');
    expect(html).toContain('value="i-trend-2"');
    expect(html).toContain('name="topic_i-trend-1"');
    expect(html).toContain('name="context_i-trend-1"');
    expect(html).toContain('name="categoryId_i-trend-2"');
    // 主題を編集者が打ち込む textarea は出さない（候補から選ぶだけ）。
    expect(html).not.toContain("<textarea");
  });

  it("正常系: 候補が無いときは取得し直しの案内を出し、フォームは出さない", () => {
    const html = renderToStaticMarkup(
      <IssueTrendsPage items={[]} categories={[category]} causeCount={3} futureCount={3} />,
    );
    expect(html).toContain("取得できませんでした");
    expect(html).not.toContain('action="/issues/generate-batch"');
  });

  it("正常系: 成功メッセージと失敗理由を表示する", () => {
    const html = renderToStaticMarkup(
      <IssueTrendsPage
        items={[]}
        categories={[category]}
        causeCount={3}
        futureCount={3}
        flash="2 件の下書きを生成しました"
        error="トレンド取得には Anthropic の API キーが必要です。"
      />,
    );
    expect(html).toContain("2 件の下書きを生成しました");
    expect(html).toContain("Anthropic");
  });
});
