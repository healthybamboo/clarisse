import { describe, expect, it } from "vitest";
import {
  type AiOpinionMapPayload,
  AiOpinionMapSchema,
  OPINION_MAP_JSON_SCHEMA,
} from "../opinionMapDraft.schema.ts";

/** JSON Schema のプロパティ集合を型安全に取り出すためのヘルパ。 */
function schemaProps(node: unknown): { required: string[]; properties: Record<string, unknown> } {
  const record = node as { required?: string[]; properties?: Record<string, unknown> };
  return { required: record.required ?? [], properties: record.properties ?? {} };
}

function validPayload(): AiOpinionMapPayload {
  return {
    leftPoleEn: "Should correct",
    leftPoleJa: "是正すべき",
    rightPoleEn: "Accept",
    rightPoleJa: "容認",
    stances: [
      {
        outletName: "The Example Times",
        positionValue: -0.6,
        oneLineEn: "Calls for tighter rules.",
        oneLineJa: "より厳しい規制を求めている。",
        sourceUrl: "https://example.com/article",
      },
    ],
  };
}

describe("OPINION_MAP_JSON_SCHEMA", () => {
  it("正常系: トップレベルの両極フィールドと stances を必須にする（問いは持たない）", () => {
    const { required } = schemaProps(OPINION_MAP_JSON_SCHEMA);
    expect(required).toEqual(
      expect.arrayContaining(["leftPoleEn", "leftPoleJa", "rightPoleEn", "rightPoleJa", "stances"]),
    );
    expect(required).not.toContain("questionEn");
    expect(OPINION_MAP_JSON_SCHEMA.additionalProperties).toBe(false);
  });

  it("正常系: stance の各フィールドを必須にする", () => {
    const { properties } = schemaProps(OPINION_MAP_JSON_SCHEMA);
    const { required } = schemaProps((properties.stances as { items: unknown }).items);
    expect(required).toEqual([
      "outletName",
      "positionValue",
      "oneLineEn",
      "oneLineJa",
      "sourceUrl",
    ]);
  });
});

describe("AiOpinionMapSchema", () => {
  it("正常系: 妥当なペイロードを受け付ける", () => {
    const parsed = AiOpinionMapSchema.parse(validPayload());
    expect(parsed.stances[0].positionValue).toBe(-0.6);
    expect(parsed.leftPoleJa).toBe("是正すべき");
  });

  it("異常系: 必須フィールドが欠けると弾く", () => {
    const { leftPoleEn: _omitted, ...missing } = validPayload();
    expect(() => AiOpinionMapSchema.parse(missing)).toThrow();
  });

  it("異常系: stance の必須フィールドが欠けると弾く", () => {
    const broken = validPayload();
    const { sourceUrl: _omitted, ...stanceMissing } = broken.stances[0];
    expect(() => AiOpinionMapSchema.parse({ ...broken, stances: [stanceMissing] })).toThrow();
  });
});
