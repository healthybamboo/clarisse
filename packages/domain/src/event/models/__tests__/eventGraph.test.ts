import { describe, expect, it } from "vitest";
import { Confidence } from "../../../issue/models/confidence";
import { EpistemicLabel } from "../../../issue/models/epistemicLabel";
import { Weight } from "../../../issue/models/weight";
import { PublishStatus, Slug } from "../../../valueObject";
import { CausalLink } from "../causalLink";
import { Event } from "../event";
import { EventDirection } from "../eventDirection";
import { EventGraph } from "../eventGraph";

function event(id: string, slug = id): Event {
  return new Event({
    id,
    slug: new Slug(slug),
    title: { en: `title ${id}`, ja: `見出し ${id}` },
    description: { en: "", ja: "" },
    confidence: new Confidence(70),
    label: EpistemicLabel.Fact,
    status: PublishStatus.Published,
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

/** 焦点 f に原因 c1・c2（c2 は c1 の原因）、未来 t1 がぶら下がるグラフ。 */
function sample(): EventGraph {
  return new EventGraph({
    events: [event("f"), event("c1"), event("c2"), event("t1")],
    links: [link("l1", "c1", "f"), link("l2", "c2", "c1"), link("l3", "f", "t1")],
  });
}

describe("EventGraph.validate", () => {
  it("正常系: 妥当なグラフは違反ゼロ", () => {
    expect(sample().validate()).toEqual([]);
    expect(sample().isValid()).toBe(true);
  });

  it("異常系: 存在しない事象を指すリンクは dangling-link", () => {
    const graph = new EventGraph({ events: [event("a")], links: [link("l", "a", "missing")] });
    expect(graph.validate().map((v) => v.code)).toContain("dangling-link");
  });

  it("異常系: 自己ループは self-loop", () => {
    const graph = new EventGraph({ events: [event("a")], links: [link("l", "a", "a")] });
    expect(graph.validate().map((v) => v.code)).toContain("self-loop");
  });

  it("異常系: 同じ端点・同じ向きのリンクが 2 本あると duplicate-link", () => {
    const graph = new EventGraph({
      events: [event("a"), event("b")],
      links: [link("l1", "a", "b"), link("l2", "a", "b")],
    });
    expect(graph.validate().map((v) => v.code)).toContain("duplicate-link");
  });

  it("異常系: 循環は cycle（グラフ全体で検査する）", () => {
    const graph = new EventGraph({
      events: [event("a"), event("b"), event("c")],
      links: [link("l1", "a", "b"), link("l2", "b", "c"), link("l3", "c", "a")],
    });
    expect(graph.validate().map((v) => v.code)).toContain("cycle");
  });

  it("異常系: 事象自身が不正なら invalid-event", () => {
    const broken = new Event({
      id: "x",
      slug: new Slug("Bad Slug"),
      title: { en: "", ja: "" },
      description: { en: "", ja: "" },
      confidence: new Confidence(70),
      label: EpistemicLabel.Fact,
      status: PublishStatus.Draft,
      occurredAt: null,
    });
    const graph = new EventGraph({ events: [broken], links: [] });
    expect(graph.validate().map((v) => v.code)).toContain("invalid-event");
  });
});

describe("EventGraph.branches", () => {
  it("正常系: 原因側は入ってくる辺を逆にたどる", () => {
    const causes = sample().branches("f", EventDirection.Cause, 3);
    expect(causes.map((b) => b.event.id)).toEqual(["c1"]);
    expect(causes[0].children.map((b) => b.event.id)).toEqual(["c2"]);
    expect(causes[0].depth).toBe(1);
    expect(causes[0].children[0].depth).toBe(2);
  });

  it("正常系: 未来側は出ていく辺をたどる", () => {
    const futures = sample().branches("f", EventDirection.Future, 3);
    expect(futures.map((b) => b.event.id)).toEqual(["t1"]);
  });

  it("正常系: 同じ事象を中心にすると原因と未来が入れ替わる（位置は視点相対）", () => {
    // c1 を中心にすると、f は未来側・c2 は原因側になる。
    const graph = sample();
    expect(graph.branches("c1", EventDirection.Future, 1).map((b) => b.event.id)).toEqual(["f"]);
    expect(graph.branches("c1", EventDirection.Cause, 1).map((b) => b.event.id)).toEqual(["c2"]);
  });

  it("正常系: 深さの上限で打ち切る", () => {
    const causes = sample().branches("f", EventDirection.Cause, 1);
    expect(causes[0].children).toEqual([]);
  });

  it("正常系: 枝は order 昇順・同順なら重み降順に並ぶ", () => {
    const graph = new EventGraph({
      events: [event("f"), event("a"), event("b"), event("c")],
      links: [
        link("l1", "a", "f", 0.2, 1),
        link("l2", "b", "f", 0.9, 0),
        link("l3", "c", "f", 0.4, 1),
      ],
    });
    expect(graph.branches("f", EventDirection.Cause, 1).map((b) => b.event.id)).toEqual([
      "b",
      "c",
      "a",
    ]);
  });

  it("正常系: 同じ事象は 1 度しか現れない（スパニング木）", () => {
    // ダイヤモンド: c → a, c → b, a → f, b → f。f から原因側は a, b と、その先の c は 1 度だけ。
    const graph = new EventGraph({
      events: [event("f"), event("a"), event("b"), event("c")],
      links: [
        link("l1", "a", "f", 0.5, 0),
        link("l2", "b", "f", 0.5, 1),
        link("l3", "c", "a"),
        link("l4", "c", "b"),
      ],
    });
    const ids: string[] = [];
    const walk = (branches: readonly { event: Event; children: unknown[] }[]): void => {
      for (const branch of branches) {
        ids.push(branch.event.id);
        walk(branch.children as { event: Event; children: unknown[] }[]);
      }
    };
    walk(graph.branches("f", EventDirection.Cause, 5));
    expect(ids).toEqual(["a", "c", "b"]);
  });

  it("異常系: 存在しない焦点なら空配列", () => {
    expect(sample().branches("missing", EventDirection.Cause, 3)).toEqual([]);
  });

  it("異常系: 深さ 0 以下なら空配列", () => {
    expect(sample().branches("f", EventDirection.Cause, 0)).toEqual([]);
  });
});
