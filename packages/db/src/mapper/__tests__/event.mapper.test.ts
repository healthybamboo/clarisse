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
import { packI18n } from "@clarisse/i18n";
import { describe, expect, it } from "vitest";
import type { PCausalLinkRow, PEventRow } from "../../schema/d1";
import { CausalLinkMapper } from "../causalLink.mapper";
import { CausalLinkInsertMapper } from "../causalLinkInsert.mapper";
import { EventMapper } from "../event.mapper";
import { EventInsertMapper } from "../eventInsert.mapper";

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
    status: PublishStatus.Published,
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
    order: 2,
    sources: [source],
  });
}

describe("EventInsertMapper / EventMapper", () => {
  it("正常系: ドメイン → 挿入行（i18n は JSON、出典は JSON 配列）", () => {
    const row = new EventInsertMapper().map(domainEvent());
    expect(row).toEqual({
      id: "e1",
      slug: "energy-prices-rise",
      title: packI18n({ en: "Energy prices rise", ja: "エネルギー価格の上昇" }),
      description: packI18n({ en: "Supply is tight.", ja: "供給が逼迫している。" }),
      confidence: 78,
      epistemicLabel: EpistemicLabel.Fact,
      occurredAt: "2026-07-01T00:00:00Z",
      sources: JSON.stringify([source]),
    });
  });

  it("正常系: 出典が無ければ sources 列は null（列を持たせない）", () => {
    const bare = new Event({ ...domainEvent(), sources: [] });
    expect(new EventInsertMapper().map(bare).sources).toBeNull();
  });

  it("正常系: 挿入行 → ドメイン → 挿入行 で往復する", () => {
    const inserted = new EventInsertMapper().map(domainEvent());
    const restored = new EventMapper().map(inserted as PEventRow);
    expect(new EventInsertMapper().map(restored)).toEqual(inserted);
  });

  it("正常系: D1 の行は常に公開済みとして復元する（状態列を持たない）", () => {
    const restored = new EventMapper().map(new EventInsertMapper().map(domainEvent()) as PEventRow);
    expect(restored.status).toBe(PublishStatus.Published);
    expect(restored.sources).toHaveLength(1);
    expect(restored.sources[0].url).toBe(source.url);
  });

  it("正常系: 未発生（予測）の事象は occurred_at が null のまま往復する", () => {
    const prediction = new Event({
      ...domainEvent(),
      occurredAt: null,
      label: EpistemicLabel.Prediction,
    });
    const row = new EventInsertMapper().map(prediction);
    expect(row.occurredAt).toBeNull();
    expect(new EventMapper().map(row as PEventRow).occurredAt).toBeNull();
  });
});

describe("CausalLinkInsertMapper / CausalLinkMapper", () => {
  it("正常系: ドメイン → 挿入行（向きは原因 → 結果のまま）", () => {
    expect(new CausalLinkInsertMapper().map(domainLink())).toEqual({
      id: "l1",
      fromEventId: "e1",
      toEventId: "e2",
      weight: 0.8,
      sortOrder: 2,
      sources: JSON.stringify([source]),
    });
  });

  it("正常系: 挿入行 → ドメイン → 挿入行 で往復する", () => {
    const inserted = new CausalLinkInsertMapper().map(domainLink());
    const restored = new CausalLinkMapper().map(inserted as PCausalLinkRow);
    expect(new CausalLinkInsertMapper().map(restored)).toEqual(inserted);
    expect(restored.weight.value).toBe(0.8);
    expect(restored.order).toBe(2);
  });

  it("正常系: 出典が無ければ sources 列は null", () => {
    const bare = new CausalLink({ ...domainLink(), sources: [] });
    expect(new CausalLinkInsertMapper().map(bare).sources).toBeNull();
  });

  it("正常系: 出典の代表画像（og:image）が行 → ドメイン → 行 で保たれる", () => {
    const withImage = new Source({ ...source, imageUrl: "https://cdn.reuters.com/energy.jpg" });
    const event = new Event({ ...domainEvent(), sources: [withImage] });

    const row = new EventInsertMapper().map(event);
    const back = new EventMapper().map({ ...row, sources: row.sources } as never);

    expect(back.sources[0].imageUrl).toBe("https://cdn.reuters.com/energy.jpg");
  });

  it("正常系: 画像を持たない旧データは imageUrl が null になる", () => {
    // 既に配信済みの行には imageUrl が無い。復元で落ちず null になること。
    const legacy = JSON.stringify([
      {
        outlet: "Reuters",
        title: "T",
        url: "https://reuters.com/a",
        note: { en: "n", ja: "メモ" },
      },
    ]);
    const back = new EventMapper().map({
      ...new EventInsertMapper().map(domainEvent()),
      sources: legacy,
    } as never);

    expect(back.sources[0].imageUrl).toBeNull();
  });
});
