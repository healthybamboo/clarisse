import { CausalLinkInsertMapper, EventInsertMapper } from "@clarisse/db";
import {
  CausalLink,
  Confidence,
  EpistemicLabel,
  Event,
  EventGraph,
  PublishStatus,
  Slug,
  Weight,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { EventGraphProjector } from "../eventGraphProjector.ts";

function event(id: string, status = PublishStatus.Published): Event {
  return new Event({
    id,
    slug: new Slug(id),
    title: { en: id, ja: id },
    description: { en: "", ja: "" },
    confidence: new Confidence(70),
    label: EpistemicLabel.Fact,
    status,
    occurredAt: null,
  });
}

function link(id: string, from: string, to: string, weight = 0.5, order = 0): CausalLink {
  return new CausalLink({
    id,
    fromEventId: from,
    toEventId: to,
    weight: new Weight(weight),
    order,
  });
}

/** deep → cause → focal → future のグラフ。 */
function graph(focalStatus = PublishStatus.Published): EventGraph {
  return new EventGraph({
    events: [event("focal", focalStatus), event("cause"), event("deep"), event("future")],
    links: [
      link("l1", "cause", "focal", 0.8),
      link("l2", "deep", "cause", 0.6),
      link("l3", "focal", "future", 0.4),
    ],
  });
}

const projector = new EventGraphProjector(new EventInsertMapper(), new CausalLinkInsertMapper());

/** 生成された文のうち、対象テーブルへの INSERT/DELETE を数える。 */
function count(sql: string[], table: string, verb: "insert" | "delete"): number {
  const head = verb === "insert" ? `insert into ${table}` : `delete from ${table}`;
  return sql.filter((s) => s.toLowerCase().startsWith(head)).length;
}

describe("EventGraphProjector.publishStatements", () => {
  it("正常系: 事象 → リンク → 枝 の順に組み立てる（FK を満たす）", () => {
    const sql = projector.publishStatements("focal", graph(), 3).map((s) => s.sql);
    const firstEvent = sql.findIndex((s) => s.toLowerCase().startsWith("insert into p_event"));
    const firstLink = sql.findIndex((s) => s.toLowerCase().startsWith("insert into p_causal_link"));
    const firstBranch = sql.findIndex((s) =>
      s.toLowerCase().startsWith("insert into v_event_branch"),
    );
    expect(firstEvent).toBeLessThan(firstLink);
    expect(firstLink).toBeLessThan(firstBranch);
  });

  it("正常系: 枝は毎回作り直す（先に焦点ぶんを削除する＝冪等）", () => {
    const sql = projector.publishStatements("focal", graph(), 3).map((s) => s.sql);
    expect(count(sql, "v_event_branch", "delete")).toBe(1);
    expect(sql[0].toLowerCase()).toContain("delete from v_event_branch");
  });

  it("正常系: 焦点から両方向・深さぶんの枝を作る", () => {
    const statements = projector.publishStatements("focal", graph(), 3);
    const sql = statements.map((s) => s.sql);
    // cause / deep / future の 3 本
    expect(count(sql, "v_event_branch", "insert")).toBe(3);
    expect(count(sql, "p_event", "insert")).toBe(4);
    expect(count(sql, "p_causal_link", "insert")).toBe(3);
  });

  it("正常系: 深さで打ち切ると枝が減る（事象とリンクは載る）", () => {
    const sql = projector.publishStatements("focal", graph(), 1).map((s) => s.sql);
    // 深さ 1 なので cause / future の 2 本だけ（deep は入らない）
    expect(count(sql, "v_event_branch", "insert")).toBe(2);
  });

  it("正常系: 未公開の事象と、それに繋がるリンクは載せない", () => {
    const withDraft = new EventGraph({
      events: [event("focal"), event("cause"), event("deep", PublishStatus.Draft)],
      links: [link("l1", "cause", "focal"), link("l2", "deep", "cause")],
    });
    const sql = projector.publishStatements("focal", withDraft, 3).map((s) => s.sql);
    expect(count(sql, "p_event", "insert")).toBe(2);
    expect(count(sql, "p_causal_link", "insert")).toBe(1);
    expect(count(sql, "v_event_branch", "insert")).toBe(1);
  });

  it("異常系: 焦点自身が未公開なら枝を消すだけ（配信に出さない）", () => {
    const statements = projector.publishStatements("focal", graph(PublishStatus.Draft), 3);
    expect(statements).toHaveLength(1);
    expect(statements[0].sql.toLowerCase()).toContain("delete from v_event_branch");
  });
});

describe("EventGraphProjector.unpublishStatements", () => {
  it("正常系: 枝だけ消す（事象とリンクは他の焦点から参照されうるので残す）", () => {
    const statements = projector.unpublishStatements("focal");
    expect(statements).toHaveLength(1);
    expect(statements[0].sql.toLowerCase()).toContain("delete from v_event_branch");
  });
});
