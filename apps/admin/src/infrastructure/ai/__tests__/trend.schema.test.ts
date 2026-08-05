import { RegionCode } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { AiTrendListSchema, buildTrendListJsonSchema } from "../trend.schema.ts";
import {
  buildTrendDiscoverPrompt,
  buildTrendResearchPrompt,
  buildTrendStructurePrompt,
  TREND_DISCOVER_SYSTEM_PROMPT,
  TREND_RESEARCH_SYSTEM_PROMPT,
  TREND_STRUCTURE_SYSTEM_PROMPT,
} from "../trendPrompt.ts";

const CATEGORIES = ["Breaking", "Economy", "Technology"];

/** 候補 1 件ぶんのスキーマノードを取り出す。 */
function itemSchema(categories: readonly string[]): Record<string, unknown> {
  const trends = (buildTrendListJsonSchema(categories).properties as Record<string, unknown>)
    .trends as Record<string, unknown>;
  return trends.items as Record<string, unknown>;
}

describe("buildTrendListJsonSchema", () => {
  it("正常系: category を必須にし、選択肢を enum で登録済みカテゴリに固定する", () => {
    const item = itemSchema(CATEGORIES);
    expect(item.required).toEqual(["headline", "summary", "occurredOn", "category"]);
    const properties = item.properties as Record<string, Record<string, unknown>>;
    expect(properties.category?.enum).toEqual(CATEGORIES);
  });

  it("正常系: 選択肢が無いときは enum を付けない（自由文字列にする）", () => {
    const properties = itemSchema([]).properties as Record<string, Record<string, unknown>>;
    expect(properties.category?.enum).toBeUndefined();
    expect(properties.category?.type).toBe("string");
  });
});

describe("AiTrendListSchema", () => {
  it("正常系: category 付きの応答をそのまま受理する", () => {
    const parsed = AiTrendListSchema.parse({
      trends: [{ headline: "円安が加速", summary: "金利差。", category: "Economy" }],
    });
    expect(parsed.trends[0]?.category).toBe("Economy");
  });

  it("正常系: category が欠けている応答は null に正規化する", () => {
    const parsed = AiTrendListSchema.parse({
      trends: [{ headline: "円安が加速", summary: "金利差。" }],
    });
    expect(parsed.trends[0]?.category).toBeNull();
  });
});

describe("トレンドのプロンプト", () => {
  const request = {
    model: "m",
    effort: null,
    count: 3,
    focus: null,
    asOfIso: "2026-07-29T00:00:00Z",
    withinDays: 7,
    categories: CATEGORIES,
    region: null,
  };

  it("正常系: 構造化フェーズの本文に選択肢のカテゴリ一覧を載せる", () => {
    const prompt = buildTrendStructurePrompt(request, "briefing");
    expect(prompt).toContain("- Economy");
    expect(prompt).toContain("- Technology");
    expect(prompt).toContain("briefing");
  });

  it("正常系: 1 回発見の本文にも選択肢のカテゴリ一覧を載せる", () => {
    expect(buildTrendDiscoverPrompt(request)).toContain("- Breaking");
  });

  it("正常系: 選択肢が無ければカテゴリの指示句を出さない", () => {
    const prompt = buildTrendDiscoverPrompt({ ...request, categories: [] });
    expect(prompt).not.toContain("Allowed categories");
  });

  it("正常系: 速報カテゴリへ既定で寄せないよう system で釘を刺す", () => {
    expect(TREND_STRUCTURE_SYSTEM_PROMPT).toContain("Do not default to a breaking-news category");
    expect(TREND_DISCOVER_SYSTEM_PROMPT).toContain("Do not default to a breaking-news category");
  });
  it("正常系: 地域を渡すと検索言語まで含む指示を本文に入れる", () => {
    // 英語だけで検索させると英語圏のニュースしか出てこない。国名だけでは足りない。
    const jp = { ...request, region: { code: RegionCode.Japan, name: "Japan" } };

    const research = buildTrendResearchPrompt(jp);
    expect(research).toContain("Region: Japan");
    expect(research).toContain("Run your searches in Japanese");
    expect(buildTrendDiscoverPrompt(jp)).toContain("Region: Japan");
  });

  it("正常系: 地域を渡さなければ地域の指示句を出さない", () => {
    expect(buildTrendResearchPrompt(request)).not.toContain("Region:");
    expect(buildTrendDiscoverPrompt(request)).not.toContain("Region:");
  });

  it("正常系: ポータルではなく原典を引くよう system で指示する", () => {
    expect(TREND_RESEARCH_SYSTEM_PROMPT).toContain("news.yahoo.co.jp");
    expect(TREND_DISCOVER_SYSTEM_PROMPT).toContain("news.yahoo.co.jp");
  });
});
