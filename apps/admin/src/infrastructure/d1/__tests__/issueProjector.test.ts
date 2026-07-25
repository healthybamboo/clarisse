import {
  CategoryInsertMapper,
  renderStatement,
  TopicCardMapper,
  TopicInsertMapper,
} from "@clarisse/db";
import {
  Category,
  CausalLink,
  CausalMap,
  CausalNode,
  Confidence,
  EpistemicLabel,
  Event,
  EventGraph,
  Issue,
  NodePosition,
  PublishStatus,
  Slug,
  Weight,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { IssueProjector } from "../issueProjector.ts";

const projector = new IssueProjector(
  new CategoryInsertMapper(),
  new TopicInsertMapper(),
  new TopicCardMapper(),
);

const category = new Category({
  id: "c1",
  slug: new Slug("economy"),
  name: { en: "Economy", ja: "経済" },
  colorToken: "cat-economy",
  status: PublishStatus.Published,
});

function node(id: string, position: NodePosition, parentId: string | null): CausalNode {
  return new CausalNode({
    id,
    position,
    title: { en: id, ja: id },
    description: { en: "", ja: "" },
    confidence: new Confidence(80),
    label: EpistemicLabel.Fact,
    parentId,
    order: 0,
  });
}

function issue(heroImageUrl: string | null = null): Issue {
  return new Issue({
    id: "i1",
    slug: new Slug("yen-160"),
    categoryId: "c1",
    focalEventId: "focal",
    title: { en: "Yen 160", ja: "円160円" },
    lead: { en: "", ja: "" },
    status: PublishStatus.Published,
    publishedAt: "2026-07-15T00:00:00Z",
    heroImageUrl,
    causalMap: new CausalMap({
      nodes: [node("cause", NodePosition.Cause, "focal"), node("focal", NodePosition.Focal, null)],
      edges: [],
    }),
  });
}

/** 焦点 focal(80) と原因 cause(80) の近傍グラフ（代表確率の導出に使う）。 */
function graph(): EventGraph {
  const event = (id: string): Event =>
    new Event({
      id,
      slug: new Slug(id),
      title: { en: id, ja: id },
      description: { en: "", ja: "" },
      confidence: new Confidence(80),
      label: EpistemicLabel.Fact,
      status: PublishStatus.Published,
      occurredAt: null,
    });
  return new EventGraph({
    events: [event("focal"), event("cause")],
    links: [
      new CausalLink({
        id: "l1",
        fromEventId: "cause",
        toEventId: "focal",
        weight: new Weight(0.7),
        order: 0,
      }),
    ],
  });
}

// IssueProjector はトピックの体裁（p_topic / v_topic_card）だけを写す。
// 因果グラフ（事象・リンク・展開済みの枝）は EventGraphProjector が別途写す（design/EVENT_GRAPH.md）。
describe("IssueProjector.publishStatements", () => {
  it("正常系: マスタ → トピック → 派生ビュー の順で組み立てる（グラフは触らない）", () => {
    const sqls = projector.publishStatements(issue(), category, graph()).map((s) => s.sql);
    expect(sqls[0]).toContain("INSERT INTO p_category");
    expect(sqls[1]).toContain("INSERT INTO p_topic");
    expect(sqls[2]).toContain("INSERT INTO v_topic_card");
    // 旧因果マップのテーブルには一切触れない。
    expect(sqls.some((s) => s.includes("p_causal_map"))).toBe(false);
    expect(sqls.some((s) => s.includes("p_causal_node"))).toBe(false);
    expect(sqls.some((s) => s.includes("p_causal_edge"))).toBe(false);
  });

  it("正常系: 焦点事象への参照を p_topic に書く", () => {
    const topic = projector
      .publishStatements(issue(), category, graph())
      .map(renderStatement)
      .find((s) => s.includes("INSERT INTO p_topic"));
    expect(topic).toContain("focal");
  });

  it("正常系: ヒーロー画像 URL を p_topic と v_topic_card の両方に書く", () => {
    const url = "https://pub-x.r2.dev/hero/i1/abc.jpg";
    const rendered = projector
      .publishStatements(issue(url), category, graph())
      .map(renderStatement);
    expect(rendered.find((s) => s.includes("INSERT INTO p_topic"))).toContain(url);
    expect(rendered.find((s) => s.includes("INSERT INTO v_topic_card"))).toContain(url);
  });

  it("正常系: v_topic_card にカテゴリ名と代表確率を焼き込む", () => {
    const card = renderStatement(
      projector.publishStatements(issue(), category, graph()).at(-1) ?? {
        sql: "",
        params: [],
      },
    );
    expect(card).toContain("cat-economy");
    expect(card).toContain("Economy");
  });
});

describe("IssueProjector.unpublishStatements", () => {
  it("正常系: 派生ビューとトピックを削除する（マスタは残す）", () => {
    const sqls = projector.unpublishStatements("i1").map((s) => s.sql);
    expect(sqls.some((s) => s.includes("DELETE FROM v_topic_card"))).toBe(true);
    expect(sqls.some((s) => s.includes("DELETE FROM p_topic"))).toBe(true);
    expect(sqls.some((s) => s.includes("p_category"))).toBe(false);
    expect(sqls.some((s) => s.includes("p_causal"))).toBe(false);
  });
});
