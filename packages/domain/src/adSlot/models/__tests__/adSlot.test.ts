import { describe, expect, it } from "vitest";
import { AdCreative } from "../adCreative";
import { AdSlot } from "../adSlot";
import { AdSlotKey } from "../adSlotKey";
import { AdSlotMode } from "../adSlotMode";

/** 妥当な直販素材。 */
function creative(over: Partial<ConstructorParameters<typeof AdCreative>[0]> = {}): AdCreative {
  return new AdCreative({
    imageUrl: "https://img.example.com/banner.png",
    linkUrl: "https://advertiser.example.com/lp",
    advertiser: "Example Corp",
    alt: "Example Corp のバナー",
    ...over,
  });
}

describe("AdCreative", () => {
  it("正常系: 画像・リンク先・広告主が揃っていれば妥当", () => {
    expect(creative().isValid()).toBe(true);
  });

  it("正常系: 代替テキストは空でもよい（装飾的なバナーもある）", () => {
    expect(creative({ alt: "" }).isValid()).toBe(true);
  });

  it("異常系: 広告主名が無ければ拒む（誰の広告か示せない広告は出さない）", () => {
    expect(creative({ advertiser: "" }).isValid()).toBe(false);
    expect(creative({ advertiser: "   " }).isValid()).toBe(false);
  });

  it("異常系: http/https 以外の URL を拒む", () => {
    expect(creative({ linkUrl: "javascript:alert(1)" }).isValid()).toBe(false);
    expect(creative({ imageUrl: "data:image/png;base64,AAA" }).isValid()).toBe(false);
    expect(creative({ imageUrl: "" }).isValid()).toBe(false);
  });
});

describe("AdSlot", () => {
  it("正常系: AdSense は素材が無くても妥当（既定の状態）", () => {
    const slot = new AdSlot({
      key: AdSlotKey.TopBelowStories,
      mode: AdSlotMode.AdSense,
      creative: null,
    });

    expect(slot.isValid()).toBe(true);
    expect(slot.servesDirect()).toBe(false);
  });

  it("正常系: 停止も素材が無くて妥当", () => {
    const slot = new AdSlot({
      key: AdSlotKey.ArticleBelowMap,
      mode: AdSlotMode.Off,
      creative: null,
    });

    expect(slot.isValid()).toBe(true);
    expect(slot.servesDirect()).toBe(false);
  });

  it("正常系: 直販は素材が揃っていれば妥当", () => {
    const slot = new AdSlot({
      key: AdSlotKey.TopBelowStories,
      mode: AdSlotMode.Direct,
      creative: creative(),
    });

    expect(slot.isValid()).toBe(true);
    expect(slot.servesDirect()).toBe(true);
  });

  it("異常系: 直販なのに素材が無い設定を拒む（空箱を描かせない）", () => {
    const slot = new AdSlot({
      key: AdSlotKey.TopBelowStories,
      mode: AdSlotMode.Direct,
      creative: null,
    });

    expect(slot.isValid()).toBe(false);
    expect(slot.servesDirect()).toBe(false);
  });

  it("異常系: 直販の素材が壊れていれば拒む（再帰的に検証する）", () => {
    const slot = new AdSlot({
      key: AdSlotKey.TopBelowStories,
      mode: AdSlotMode.Direct,
      creative: creative({ linkUrl: "javascript:alert(1)" }),
    });

    expect(slot.isValid()).toBe(false);
  });

  it("異常系: 未知の枠キー・モードを拒む", () => {
    const badKey = new AdSlot({
      key: "NOPE" as AdSlotKey,
      mode: AdSlotMode.AdSense,
      creative: null,
    });
    const badMode = new AdSlot({
      key: AdSlotKey.TopBelowStories,
      mode: "NOPE" as AdSlotMode,
      creative: null,
    });

    expect(badKey.isValid()).toBe(false);
    expect(badMode.isValid()).toBe(false);
  });

  it("正常系: ID は枠キーと 1 対 1（枠が増減しない限り行も増減しない）", () => {
    const slot = new AdSlot({
      key: AdSlotKey.ArticleBelowMap,
      mode: AdSlotMode.AdSense,
      creative: null,
    });

    expect(slot.id).toBe(AdSlotKey.ArticleBelowMap);
  });
});
