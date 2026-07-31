import {
  ImageBrightness,
  ImageColorTone,
  ImageComposition,
  ImageMood,
  ImageProvenance,
} from "@clarisse/domain";
import { describe, expect, it } from "vitest";
import { ImageAssetMapper, type ImageAssetRow } from "../imageAsset.mapper.ts";
import { ImageAssetRowMapper } from "../imageAssetRow.mapper.ts";

function row(overrides: Partial<ImageAssetRow> = {}): ImageAssetRow {
  return {
    id: "img-1",
    url: "https://cdn.example/a.jpg",
    provenance: ImageProvenance.AiGenerated,
    licenseName: null,
    creditRequired: false,
    creditText: null,
    subject: "パソコン",
    scene: "オフィス",
    topicField: "技術",
    mood: ImageMood.Neutral,
    dominantColor: "青",
    colorTone: ImageColorTone.Cool,
    brightness: ImageBrightness.Medium,
    composition: ImageComposition.CloseUp,
    hasPeople: false,
    hasText: false,
    keywords: '["リモートワーク","端末"]',
    ...overrides,
  };
}

describe("ImageAssetMapper", () => {
  it("正常系: 行をドメインへ写す", () => {
    const asset = new ImageAssetMapper().map(row());

    expect(asset.id).toBe("img-1");
    expect(asset.provenance).toBe(ImageProvenance.AiGenerated);
    expect(asset.properties.subject).toBe("パソコン");
    expect(asset.properties.keywords).toEqual(["リモートワーク", "端末"]);
  });

  it("正常系: キーワードが空・NULL でも空配列になる", () => {
    expect(new ImageAssetMapper().map(row({ keywords: null })).properties.keywords).toEqual([]);
    expect(new ImageAssetMapper().map(row({ keywords: "[]" })).properties.keywords).toEqual([]);
  });

  it("異常系: キーワードの JSON が壊れていても画像は使える（空配列に落とす）", () => {
    // キーワードは補助でしかないので、壊れていることを理由に画像そのものを落とさない。
    expect(new ImageAssetMapper().map(row({ keywords: "{壊れ" })).properties.keywords).toEqual([]);
  });

  it("異常系: キーワード配列に文字列でない要素があれば捨てる", () => {
    expect(
      new ImageAssetMapper().map(row({ keywords: '["ok",1,null]' })).properties.keywords,
    ).toEqual(["ok"]);
  });
});

describe("ImageAssetRowMapper", () => {
  it("正常系: ドメインを挿入行へ写す", () => {
    const asset = new ImageAssetMapper().map(row());

    expect(new ImageAssetRowMapper().map(asset)).toEqual(row());
  });

  it("正常系: 行 → ドメイン → 行 の往復で値が変わらない（クレジット有り）", () => {
    const original = row({
      provenance: ImageProvenance.StockFree,
      licenseName: "CC BY 4.0",
      creditRequired: true,
      creditText: "Photo by X / CC BY 4.0",
      hasPeople: true,
      hasText: true,
      mood: ImageMood.Tense,
      colorTone: ImageColorTone.Warm,
      brightness: ImageBrightness.Dark,
      composition: ImageComposition.Overhead,
    });

    const round = new ImageAssetRowMapper().map(new ImageAssetMapper().map(original));

    expect(round).toEqual(original);
  });

  it("正常系: キーワードが空でも `[]` を書く（NULL と取り違えない）", () => {
    const asset = new ImageAssetMapper().map(row({ keywords: null }));

    expect(new ImageAssetRowMapper().map(asset).keywords).toBe("[]");
  });
});
