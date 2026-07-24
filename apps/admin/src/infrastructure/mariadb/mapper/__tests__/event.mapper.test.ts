import {
  CausalLink,
  Confidence,
  EpistemicLabel,
  Event,
  PublishStatus,
  Slug,
  Source,
  Weight,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { CausalLinkMapper, type CausalLinkRow } from "../causalLink.mapper.ts";
import { CausalLinkRowMapper } from "../causalLinkRow.mapper.ts";
import { EventMapper, type EventRow } from "../event.mapper.ts";
import { EventRowMapper } from "../eventRow.mapper.ts";

const source = new Source({
  outlet: "Reuters",
  title: "Energy prices climb",
  url: "https://www.reuters.com/markets/energy",
  note: { en: "Prices up 12%.", ja: "価格は 12% 上昇。" },
});

function domainEvent(): Event {
  return new Event({
    id: "e1",
    slug: new Slug("energy-prices-rise"),
    title: { en: "Energy prices rise", ja: "エネルギー価格の上昇" },
    description: { en: "Supply is tight.", ja: "供給が逼迫している。" },
    confidence: new Confidence(78),
    label: EpistemicLabel.Fact,
    status: PublishStatus.Draft,
    occurredAt: "2026-07-01T00:00:00Z",
    sources: [source],
  });
}

function domainLink(): CausalLink {
  return new CausalLink({
    id: "l1",
    fromEventId: "e1",
    toEventId: "e2",
    weight: new Weight(0.8),
    order: 3,
    sources: [source],
  });
}

/** 挿入行に監査列を足して読み取り行にする（DB の既定値ぶん）。 */
function asReadRow(row: ReturnType<EventRowMapper["map"]>): EventRow {
  return {
    ...row,
    sources: row.sources ?? null,
    occurredAt: row.occurredAt ?? null,
    createdAt: "2026-07-24 00:00:00",
    updatedAt: "2026-07-24 00:00:00",
  } as EventRow;
}

describe("EventRowMapper / EventMapper", () => {
  it("正常系: ドメイン → 挿入行（i18n は JSON、出典は JSON 配列、状態を保つ）", () => {
    expect(new EventRowMapper().map(domainEvent())).toEqual({
      id: "e1",
      slug: "energy-prices-rise",
      title: '{"en":"Energy prices rise","ja":"エネルギー価格の上昇"}',
      description: '{"en":"Supply is tight.","ja":"供給が逼迫している。"}',
      confidence: 78,
      epistemicLabel: EpistemicLabel.Fact,
      sources: JSON.stringify([source]),
      publishStatus: PublishStatus.Draft,
      occurredAt: "2026-07-01T00:00:00Z",
    });
  });

  it("正常系: 挿入行 → ドメイン → 挿入行 で往復する（下書き状態も保つ）", () => {
    const inserted = new EventRowMapper().map(domainEvent());
    const restored = new EventMapper().map(asReadRow(inserted));
    expect(new EventRowMapper().map(restored)).toEqual(inserted);
    expect(restored.status).toBe(PublishStatus.Draft);
  });

  it("正常系: 出典が無ければ sources 列は null（列を持たせない）", () => {
    const bare = new Event({ ...domainEvent(), sources: [] });
    expect(new EventRowMapper().map(bare).sources).toBeNull();
    expect(new EventMapper().map(asReadRow(new EventRowMapper().map(bare))).sources).toEqual([]);
  });

  it("正常系: 未発生（予測）の事象は occurred_at が null のまま往復する", () => {
    const prediction = new Event({
      ...domainEvent(),
      occurredAt: null,
      label: EpistemicLabel.Prediction,
    });
    const row = new EventRowMapper().map(prediction);
    expect(row.occurredAt).toBeNull();
    expect(new EventMapper().map(asReadRow(row)).occurredAt).toBeNull();
  });

  it("正常系: 監査列はドメインに持ち込まない", () => {
    const restored = new EventMapper().map(asReadRow(new EventRowMapper().map(domainEvent())));
    expect(Object.keys(restored)).not.toContain("createdAt");
    expect(Object.keys(restored)).not.toContain("updatedAt");
  });
});

describe("CausalLinkRowMapper / CausalLinkMapper", () => {
  it("正常系: ドメイン → 挿入行（向きは原因 → 結果のまま）", () => {
    expect(new CausalLinkRowMapper().map(domainLink())).toEqual({
      id: "l1",
      fromEventId: "e1",
      toEventId: "e2",
      weight: 0.8,
      sortOrder: 3,
      sources: JSON.stringify([source]),
    });
  });

  it("正常系: 挿入行 → ドメイン → 挿入行 で往復する", () => {
    const inserted = new CausalLinkRowMapper().map(domainLink());
    const restored = new CausalLinkMapper().map({
      ...inserted,
      sources: inserted.sources ?? null,
    } as CausalLinkRow);
    expect(new CausalLinkRowMapper().map(restored)).toEqual(inserted);
    expect(restored.order).toBe(3);
  });

  it("正常系: 出典が無ければ sources 列は null", () => {
    const bare = new CausalLink({ ...domainLink(), sources: [] });
    expect(new CausalLinkRowMapper().map(bare).sources).toBeNull();
  });
});
