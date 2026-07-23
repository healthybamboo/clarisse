import { EpistemicLabel, NodePosition, PublishStatus } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { NewIssueInputSchema } from "../issueInput.schema.ts";

function validBody(): unknown {
  return {
    id: "i1",
    slug: "yen-160",
    categoryId: "c1",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "lead", ja: "リード" },
    status: PublishStatus.Draft,
    publishedAt: null,
    heroImageUrl: null,
    causalMap: {
      nodes: [
        {
          id: "n-focal",
          position: NodePosition.Focal,
          title: { en: "Focal", ja: "焦点" },
          description: { en: "", ja: "" },
          confidence: 90,
          label: EpistemicLabel.Fact,
          parentId: null,
          order: 0,
        },
      ],
      edges: [],
    },
  };
}

describe("NewIssueInputSchema", () => {
  it("正常系: 妥当なボディを検証済みコマンドへ parse する", () => {
    const parsed = NewIssueInputSchema.parse(validBody());
    expect(parsed.id).toBe("i1");
    expect(parsed.status).toBe(PublishStatus.Draft);
    expect(parsed.causalMap.nodes).toHaveLength(1);
  });

  it("異常系: i18n の片方欠落を弾く（title.ja 無し）", () => {
    const bad = { ...(validBody() as Record<string, unknown>), title: { en: "only-en" } };
    expect(() => NewIssueInputSchema.parse(bad)).toThrow();
  });

  it("異常系: 未知の enum 値（position）を弾く", () => {
    const body = validBody() as { causalMap: { nodes: Array<Record<string, unknown>> } };
    body.causalMap.nodes[0] = { ...body.causalMap.nodes[0], position: "SIDEWAYS" };
    expect(() => NewIssueInputSchema.parse(body)).toThrow();
  });

  it("異常系: 必須フィールド欠落（id 無し）を弾く", () => {
    const { id: _omit, ...rest } = validBody() as Record<string, unknown>;
    expect(() => NewIssueInputSchema.parse(rest)).toThrow();
  });
});
