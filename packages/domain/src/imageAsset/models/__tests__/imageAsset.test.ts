import { describe, expect, it } from "vitest";
import { InvalidImageAssetError } from "../../../errors";
import { ImageProvenance } from "../../../valueObject";
import { ImageAsset } from "../imageAsset";
import {
  ImageBrightness,
  ImageColorTone,
  ImageComposition,
  ImageMood,
  type ImageProperties,
} from "../imageProperties";

function properties(overrides: Partial<ImageProperties> = {}): ImageProperties {
  return {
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
    keywords: ["リモートワーク"],
    ...overrides,
  };
}

function asset(overrides: Partial<ConstructorParameters<typeof ImageAsset>[0]> = {}): ImageAsset {
  return new ImageAsset({
    id: "img-1",
    url: "https://cdn.example/a.jpg",
    provenance: ImageProvenance.OwnPhoto,
    licenseName: null,
    creditRequired: false,
    creditText: null,
    properties: properties(),
    ...overrides,
  });
}

describe("ImageAsset.isValid", () => {
  it("正常系: URL と被写体・分野がそろっていれば妥当", () => {
    expect(asset().isValid()).toBe(true);
  });

  it("異常系: URL が http(s) でなければ不正", () => {
    expect(asset({ url: "cdn.example/a.jpg" }).isValid()).toBe(false);
  });

  it("異常系: 被写体・分野が空なら不正（検索で引けない画像を貯めない）", () => {
    expect(asset({ properties: properties({ subject: "" }) }).isValid()).toBe(false);
    expect(asset({ properties: properties({ topicField: "" }) }).isValid()).toBe(false);
  });

  it("異常系: クレジットが要るのに文言が無ければ不正（表示義務を満たせない）", () => {
    expect(asset({ creditRequired: true, creditText: null }).isValid()).toBe(false);
    expect(asset({ creditRequired: true, creditText: "" }).isValid()).toBe(false);
  });

  it("正常系: クレジットが要るなら文言があれば妥当", () => {
    expect(asset({ creditRequired: true, creditText: "Photo by X / CC BY 4.0" }).isValid()).toBe(
      true,
    );
  });
});

describe("ImageAsset.disclosure", () => {
  it("正常系: AI 生成画像は設定に関わらず明示する", () => {
    // 報道で AI 画像を黙って載せない、が要件。creditRequired の設定では無効化できない。
    expect(
      asset({ provenance: ImageProvenance.AiGenerated, creditRequired: false }).disclosure(),
    ).toBe("AI生成画像");
  });

  it("正常系: AI 生成でクレジットもあるなら両方出す", () => {
    expect(
      asset({
        provenance: ImageProvenance.AiGenerated,
        creditRequired: true,
        creditText: "Generated with X",
      }).disclosure(),
    ).toBe("AI生成画像・Generated with X");
  });

  it("正常系: フリー素材で表示義務があればクレジットを出す", () => {
    expect(
      asset({
        provenance: ImageProvenance.StockFree,
        licenseName: "CC BY 4.0",
        creditRequired: true,
        creditText: "Photo by X / CC BY 4.0",
      }).disclosure(),
    ).toBe("Photo by X / CC BY 4.0");
  });

  it("正常系: 表示義務の無いフリー素材は何も出さない", () => {
    expect(
      asset({ provenance: ImageProvenance.StockFree, creditRequired: false }).disclosure(),
    ).toBeNull();
  });

  it("正常系: 自分で撮った写真は何も出さない", () => {
    expect(asset({ provenance: ImageProvenance.OwnPhoto }).disclosure()).toBeNull();
  });
});

describe("ImageAsset.of", () => {
  it("正常系: 妥当な入力は検証済みの値を返す", () => {
    expect(ImageAsset.of({ ...asset(), properties: properties() }).id).toBe("img-1");
  });

  it("異常系: 不正な入力は送出して弾く", () => {
    expect(() =>
      ImageAsset.of({
        id: "img-1",
        url: "https://cdn.example/a.jpg",
        provenance: ImageProvenance.StockFree,
        licenseName: "CC BY 4.0",
        creditRequired: true,
        creditText: null,
        properties: properties(),
      }),
    ).toThrow(InvalidImageAssetError);
  });
});
