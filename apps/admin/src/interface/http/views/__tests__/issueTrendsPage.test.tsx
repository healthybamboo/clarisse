import { Category, PublishStatus, Slug } from "@clarisse/domain";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IssueTrendsPage, type TrendItem } from "../IssueTrendsPage.tsx";

/** カテゴリを 1 件組み立てる。 */
function category(id: string, slug: string, en: string, ja: string): Category {
  return new Category({
    id,
    slug: new Slug(slug),
    name: { en, ja },
    colorToken: `--cat-${slug}`,
    status: PublishStatus.Published,
  });
}

/** 先頭が「速報」＝ defaultValue が無いとブラウザがここを選んでしまう並び。 */
const categories = [
  category("c-breaking", "breaking", "Breaking", "速報"),
  category("c1", "econ", "Economy", "経済"),
  category("c2", "technology", "Technology", "テクノロジー"),
];

const items: TrendItem[] = [
  {
    issueId: "i-trend-1",
    headline: "円安が加速",
    occurredOn: "2026-07-28",
    summary: "日米金利差でドル高円安が進む。",
    categoryId: "c1",
  },
  {
    issueId: "i-trend-2",
    headline: "AI 規制強化",
    occurredOn: "2026-07-28",
    summary: "各国が生成 AI の規制を進める。",
    categoryId: "c2",
  },
];

describe("IssueTrendsPage", () => {
  it("正常系: 全候補を 1 つのまとめ生成フォームに収め、候補ごとにチェックと hidden を出す", () => {
    const html = renderToStaticMarkup(
      <IssueTrendsPage
        items={items}
        categories={categories}
        regions={[]}
        regionId=""
        causeCount={3}
        futureCount={3}
      />,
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

  it("正常系: AI が分類したカテゴリを select の初期選択にする（先頭の速報に当たらない）", () => {
    const html = renderToStaticMarkup(
      <IssueTrendsPage
        items={items}
        categories={categories}
        regions={[]}
        regionId=""
        causeCount={3}
        futureCount={3}
      />,
    );
    // React の SSR は defaultValue を該当 option の selected として描く。
    expect(html).toContain('<option value="c1" selected="">経済</option>');
    expect(html).toContain('<option value="c2" selected="">テクノロジー</option>');
    expect(html).not.toContain('<option value="c-breaking" selected="">');
  });

  it("正常系: 分類できなかった候補は未選択のプレースホルダを初期選択にする", () => {
    const html = renderToStaticMarkup(
      <IssueTrendsPage
        items={[{ ...items[0], categoryId: null } as TrendItem]}
        categories={categories}
        regions={[]}
        regionId=""
        causeCount={3}
        futureCount={3}
      />,
    );
    expect(html).toContain('<option value="" selected="">カテゴリを選ぶ</option>');
    expect(html).not.toContain('<option value="c-breaking" selected="">');
  });

  it("正常系: 主操作と控えめな副操作（バックグラウンド）を縦に分けて出す", () => {
    const html = renderToStaticMarkup(
      <IssueTrendsPage
        items={items}
        categories={categories}
        regions={[]}
        regionId=""
        causeCount={3}
        futureCount={3}
      />,
    );
    // 送信ボタンを横並びにする実行バーは使わない。
    expect(html).not.toContain('class="tactions"');
    expect(html).toContain('class="genactions"');
    expect(html).toContain('class="genactions-alt"');
    // 押せる導線は減らさない（同期生成とバックグラウンド生成の両方が残る）。
    expect(html).toContain("選択した話題をまとめて生成");
    expect(html).toContain('name="mode" value="background"');
    // バックグラウンドは控えめなゴーストボタン。
    expect(html).toMatch(/class="btn btn--ghost btn--sm"[^>]*name="mode"/);
  });

  it("正常系: 候補が無いときは取得し直しの案内を出し、フォームは出さない", () => {
    const html = renderToStaticMarkup(
      <IssueTrendsPage
        items={[]}
        categories={categories}
        regions={[]}
        regionId=""
        causeCount={3}
        futureCount={3}
      />,
    );
    expect(html).toContain("取得できませんでした");
    expect(html).not.toContain('action="/issues/generate-batch"');
  });

  it("正常系: 成功メッセージと失敗理由を表示する", () => {
    const html = renderToStaticMarkup(
      <IssueTrendsPage
        items={[]}
        categories={categories}
        regions={[]}
        regionId=""
        causeCount={3}
        futureCount={3}
        flash="2 件の下書きを生成しました"
        error="トレンド取得には Anthropic の API キーが必要です。"
      />,
    );
    expect(html).toContain("2 件の下書きを生成しました");
    expect(html).toContain("Anthropic");
  });

  it("正常系: 候補の日付を出して鮮度を確かめられるようにする", () => {
    const html = renderToStaticMarkup(
      <IssueTrendsPage
        items={items}
        categories={categories}
        regions={[]}
        regionId=""
        causeCount={3}
        futureCount={3}
      />,
    );

    expect(html).toContain("2026-07-28");
  });
});
