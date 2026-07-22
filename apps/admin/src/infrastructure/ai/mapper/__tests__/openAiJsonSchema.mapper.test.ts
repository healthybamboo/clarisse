import { describe, expect, it } from "vitest";
import { ISSUE_DRAFT_JSON_SCHEMA } from "../../issueDraft.schema.ts";
import { OpenAiJsonSchemaMapper } from "../openAiJsonSchema.mapper.ts";

const mapper = new OpenAiJsonSchemaMapper();

/**
 * スキーマ内のすべてのオブジェクトノードを列挙する（不変条件の一括検証用）。
 * @param node - 走査するノード。
 * @returns オブジェクト型のノード配列。
 */
function objectNodes(node: unknown): Record<string, unknown>[] {
  if (typeof node !== "object" || node === null || Array.isArray(node)) return [];
  const record = node as Record<string, unknown>;
  const here = record.type === "object" && record.properties ? [record] : [];
  const children = Object.values(record).flatMap((value) => objectNodes(value));
  return [...here, ...children];
}

describe("OpenAiJsonSchemaMapper", () => {
  it("正常系: すべてのオブジェクトに additionalProperties: false を付ける", () => {
    const normalized = mapper.map({
      type: "object",
      properties: { child: { type: "object", properties: { a: { type: "string" } } } },
    });
    for (const node of objectNodes(normalized)) {
      expect(node.additionalProperties).toBe(false);
    }
  });

  it("正常系: すべてのプロパティを required に列挙する", () => {
    const normalized = mapper.map({
      type: "object",
      properties: { a: { type: "string" }, b: { type: "integer" } },
      required: ["a"],
    });
    expect(normalized.required).toEqual(["a", "b"]);
  });

  it("正常系: 配列の items を再帰的に正規化する", () => {
    const normalized = mapper.map({
      type: "object",
      properties: {
        items: {
          type: "array",
          items: { type: "object", properties: { a: { type: "string" } } },
        },
      },
    });
    const items = (normalized.properties as Record<string, Record<string, unknown>>).items;
    const item = items.items as Record<string, unknown>;
    expect(item.additionalProperties).toBe(false);
    expect(item.required).toEqual(["a"]);
  });

  it("正常系: description や enum などの他のキーはそのまま残す", () => {
    const normalized = mapper.map({
      type: "object",
      properties: {
        label: { type: "string", enum: ["A", "B"], description: "何か" },
      },
    });
    const label = (normalized.properties as Record<string, Record<string, unknown>>).label;
    expect(label.enum).toEqual(["A", "B"]);
    expect(label.description).toBe("何か");
  });

  it("正常系: 入力のスキーマを書き換えない（純粋）", () => {
    const source = { type: "object", properties: { a: { type: "string" } } };
    const before = JSON.stringify(source);
    mapper.map(source);
    expect(JSON.stringify(source)).toBe(before);
  });

  it("正常系: 実際の下書きスキーマが strict モードの不変条件を満たす", () => {
    const nodes = objectNodes(mapper.map(ISSUE_DRAFT_JSON_SCHEMA));
    expect(nodes.length).toBeGreaterThan(2);
    for (const node of nodes) {
      expect(node.additionalProperties).toBe(false);
      expect(node.required).toEqual(Object.keys(node.properties as Record<string, unknown>));
    }
  });
});
