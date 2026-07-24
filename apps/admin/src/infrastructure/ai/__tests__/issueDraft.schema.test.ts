import { describe, expect, it } from "vitest";
import {
  AiIssueDraftSchema,
  ISSUE_DRAFT_JSON_SCHEMA,
  SOURCED_ISSUE_DRAFT_JSON_SCHEMA,
} from "../issueDraft.schema.ts";

/** JSON Schema のノード（causes[].items）を取り出す。 */
function nodeSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const props = schema.properties as Record<string, { items: Record<string, unknown> }>;
  return props.causes.items;
}

describe("ISSUE_DRAFT_JSON_SCHEMA / SOURCED_ISSUE_DRAFT_JSON_SCHEMA", () => {
  it("正常系: 基本スキーマは sources を要求しない", () => {
    const node = nodeSchema(ISSUE_DRAFT_JSON_SCHEMA);
    expect((node.required as string[]).includes("sources")).toBe(false);
    expect((ISSUE_DRAFT_JSON_SCHEMA.required as string[]).includes("focalSources")).toBe(false);
  });

  it("正常系: 出典つきスキーマは各ノードと焦点に sources を要求する", () => {
    const node = nodeSchema(SOURCED_ISSUE_DRAFT_JSON_SCHEMA);
    expect((node.required as string[]).includes("sources")).toBe(true);
    expect((SOURCED_ISSUE_DRAFT_JSON_SCHEMA.required as string[]).includes("focalSources")).toBe(
      true,
    );
    // 入れ子の子ノードにも sources を要求する。
    const child = (node.properties as Record<string, { items: Record<string, unknown> }>).children
      .items;
    expect((child.required as string[]).includes("sources")).toBe(true);
  });
});

describe("AiIssueDraftSchema", () => {
  const base = {
    slug: "yen-160",
    titleEn: "t",
    titleJa: "t",
    leadEn: "l",
    leadJa: "l",
    focalDescriptionEn: "d",
    focalDescriptionJa: "d",
    focalConfidence: 90,
    focalLabel: "FACT",
  };

  it("正常系: sources 省略時は空配列にフォールバックする", () => {
    const parsed = AiIssueDraftSchema.parse({
      ...base,
      causes: [
        {
          titleEn: "c",
          titleJa: "c",
          descriptionEn: "d",
          descriptionJa: "d",
          confidence: 70,
          label: "FACT",
          weight: 0.8,
        },
      ],
      futures: [],
    });
    expect(parsed.focalSources).toEqual([]);
    expect(parsed.causes[0].sources).toEqual([]);
  });

  it("正常系: sources が来ればそのまま保持する", () => {
    const parsed = AiIssueDraftSchema.parse({
      ...base,
      focalSources: [
        { outlet: "Reuters", title: "T", url: "https://r.com/a", noteEn: "n", noteJa: "注" },
      ],
      causes: [],
      futures: [],
    });
    expect(parsed.focalSources[0].url).toBe("https://r.com/a");
  });
});
