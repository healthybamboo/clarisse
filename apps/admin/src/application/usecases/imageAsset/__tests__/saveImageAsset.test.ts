import "reflect-metadata";
import {
  type ImageAsset,
  ImageBrightness,
  ImageColorTone,
  ImageComposition,
  ImageMood,
  ImageProvenance,
  InvalidImageAssetError,
} from "@clarisse/domain";
import { container } from "tsyringe";
import { beforeEach, describe, expect, it } from "vitest";
import { TOKENS } from "../../../../di/tokens.ts";
import type { ImageAssetRepository } from "../../../ports/imageAssetRepository.ts";
import { DeleteImageAsset } from "../deleteImageAsset.ts";
import { GetImageAssets } from "../getImageAssets.ts";
import type { ImageAssetCommand } from "../imageAssetCommand.ts";
import { SaveImageAsset } from "../saveImageAsset.ts";

/** in-memory の {@link ImageAssetRepository} fake。 */
class InMemoryImageAssets implements ImageAssetRepository {
  readonly store = new Map<string, ImageAsset>();
  async save(asset: ImageAsset): Promise<void> {
    this.store.set(asset.id, asset);
  }
  async findById(id: string): Promise<ImageAsset | null> {
    return this.store.get(id) ?? null;
  }
  async findAll(): Promise<ImageAsset[]> {
    return [...this.store.values()];
  }
  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}

function command(overrides: Partial<ImageAssetCommand> = {}): ImageAssetCommand {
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
    keywords: ["端末"],
    ...overrides,
  };
}

describe("SaveImageAsset", () => {
  let repo: InMemoryImageAssets;

  /**
   * 画像ライブラリの fake を挿した子コンテナからユースケースを解決する。
   * @returns 3 つのユースケース。
   */
  function build(): {
    save: SaveImageAsset;
    list: GetImageAssets;
    remove: DeleteImageAsset;
  } {
    const c = container.createChildContainer();
    c.register(TOKENS.IMAGE_ASSET_REPOSITORY, { useValue: repo });
    return {
      save: c.resolve(SaveImageAsset),
      list: c.resolve(GetImageAssets),
      remove: c.resolve(DeleteImageAsset),
    };
  }

  beforeEach(() => {
    repo = new InMemoryImageAssets();
  });

  it("正常系: 検証を通った画像を保存する", async () => {
    const saved = await build().save.execute(command());

    expect(saved.id).toBe("img-1");
    expect(await repo.findById("img-1")).not.toBeNull();
  });

  it("正常系: AI 生成画像は読者向けの明示文言を持つ", async () => {
    const saved = await build().save.execute(command());

    expect(saved.disclosure()).toBe("AI生成画像");
  });

  it("異常系: クレジットが要るのに文言が無い画像は貯めさせない", async () => {
    // 半端な画像を貯めると、自動選択が拾ったときに表示義務を満たせない。入口で弾く。
    await expect(
      build().save.execute(
        command({ provenance: ImageProvenance.StockFree, creditRequired: true, creditText: null }),
      ),
    ).rejects.toThrow(InvalidImageAssetError);
    expect(repo.store.size).toBe(0);
  });

  it("異常系: 分野が空の画像は貯めさせない（検索で引けない）", async () => {
    await expect(build().save.execute(command({ topicField: "" }))).rejects.toThrow(
      InvalidImageAssetError,
    );
  });

  it("正常系: 同じ ID で保存し直すと差し替わる（ラベルの手直し）", async () => {
    await build().save.execute(command());
    await build().save.execute(command({ subject: "サーバー" }));

    expect(repo.store.size).toBe(1);
    expect((await repo.findById("img-1"))?.properties.subject).toBe("サーバー");
  });
});

describe("GetImageAssets / DeleteImageAsset", () => {
  let repo: InMemoryImageAssets;

  /**
   * 画像ライブラリの fake を挿した子コンテナからユースケースを解決する。
   * @returns 3 つのユースケース。
   */
  function build(): {
    save: SaveImageAsset;
    list: GetImageAssets;
    remove: DeleteImageAsset;
  } {
    const c = container.createChildContainer();
    c.register(TOKENS.IMAGE_ASSET_REPOSITORY, { useValue: repo });
    return {
      save: c.resolve(SaveImageAsset),
      list: c.resolve(GetImageAssets),
      remove: c.resolve(DeleteImageAsset),
    };
  }

  beforeEach(() => {
    repo = new InMemoryImageAssets();
  });

  it("正常系: 登録済みの画像を一覧できる", async () => {
    await build().save.execute(command());
    await build().save.execute(command({ id: "img-2" }));

    expect((await build().list.execute()).map((a) => a.id)).toEqual(["img-1", "img-2"]);
  });

  it("正常系: ライブラリから外せる", async () => {
    await build().save.execute(command());

    await build().remove.execute("img-1");

    expect(await repo.findById("img-1")).toBeNull();
  });

  it("異常系: 存在しない画像を外しても落ちない", async () => {
    await expect(build().remove.execute("missing")).resolves.toBeUndefined();
  });
});
