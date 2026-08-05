import { AdCreative, AdSlot, AdSlotKey, AdSlotMode } from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import type { PAdSlotRow } from "../../schema/d1";
import { AdSlotMapper } from "../adSlot.mapper";
import { AdSlotInsertMapper } from "../adSlotInsert.mapper";

const toDomain = new AdSlotMapper();
const toInsert = new AdSlotInsertMapper();

/** 直販の行。 */
function directRow(over: Partial<PAdSlotRow> = {}): PAdSlotRow {
  return {
    id: AdSlotKey.TopBelowStories,
    mode: AdSlotMode.Direct,
    creativeImageUrl: "https://img.example.com/b.png",
    creativeLinkUrl: "https://ad.example.com/lp",
    creativeAdvertiser: "Example Corp",
    creativeAlt: "バナー",
    ...over,
  };
}

describe("AdSlotMapper", () => {
  it("正常系: 直販の行を素材つきのドメインへ写す", () => {
    const slot = toDomain.map(directRow());

    expect(slot.key).toBe(AdSlotKey.TopBelowStories);
    expect(slot.mode).toBe(AdSlotMode.Direct);
    expect(slot.creative?.advertiser).toBe("Example Corp");
    expect(slot.servesDirect()).toBe(true);
  });

  it("正常系: AdSense の行は素材なしで写す", () => {
    const slot = toDomain.map(
      directRow({
        mode: AdSlotMode.AdSense,
        creativeImageUrl: null,
        creativeLinkUrl: null,
        creativeAdvertiser: null,
        creativeAlt: null,
      }),
    );

    expect(slot.mode).toBe(AdSlotMode.AdSense);
    expect(slot.creative).toBeNull();
    expect(slot.isValid()).toBe(true);
  });

  it("異常系: 素材が欠けた直販の行は素材を null にする（壊れた広告を組み立てない）", () => {
    // リンク先だけ欠けた行。ここで無理に組み立てると押せないバナーが出る。
    const slot = toDomain.map(directRow({ creativeLinkUrl: null }));

    expect(slot.creative).toBeNull();
    // 直販なのに素材が無いので、ドメインの不変条件で弾かれる。
    expect(slot.isValid()).toBe(false);
  });

  it("正常系: 代替テキストが無ければ空文字にする", () => {
    expect(toDomain.map(directRow({ creativeAlt: null })).creative?.alt).toBe("");
  });
});

describe("AdSlotInsertMapper", () => {
  it("正常系: 直販の素材をそのまま列へ写す", () => {
    const row = toInsert.map(toDomain.map(directRow()));

    expect(row).toEqual({
      id: AdSlotKey.TopBelowStories,
      mode: AdSlotMode.Direct,
      creativeImageUrl: "https://img.example.com/b.png",
      creativeLinkUrl: "https://ad.example.com/lp",
      creativeAdvertiser: "Example Corp",
      creativeAlt: "バナー",
    });
  });

  it("正常系: 直販以外は素材を配信しない（古い広告主が再浮上しないように）", () => {
    const slot = new AdSlot({
      key: AdSlotKey.TopBelowStories,
      mode: AdSlotMode.AdSense,
      creative: new AdCreative({
        imageUrl: "https://img.example.com/old.png",
        linkUrl: "https://old.example.com/",
        advertiser: "Old Corp",
        alt: "",
      }),
    });

    const row = toInsert.map(slot);

    expect(row.creativeImageUrl).toBeNull();
    expect(row.creativeAdvertiser).toBeNull();
  });

  it("正常系: 行 → ドメイン → 行で往復しても変わらない", () => {
    const row = directRow();

    expect(toInsert.map(toDomain.map(row))).toEqual(row);
  });
});
