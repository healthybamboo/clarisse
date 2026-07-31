import { ImageAsset } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { ImageAssetRepository } from "../../ports/imageAssetRepository.ts";
import type { ImageAssetCommand } from "./imageAssetCommand.ts";

/**
 * 画像ライブラリへ 1 枚を登録・更新するユースケース。
 *
 * **`ImageAsset.of` で検証してから保存する**。出所やクレジットが半端な画像を貯めると、いざ記事に
 * 使うときに表示義務を満たせない（そして自動選択が拾ってしまう）。入口で弾く。
 */
@injectable()
export class SaveImageAsset {
  constructor(
    @inject(TOKENS.IMAGE_ASSET_REPOSITORY) private readonly repository: ImageAssetRepository,
  ) {}

  /**
   * 画像を登録・更新する。
   * @param command - 検証済みの入力（{@link ImageAssetCommand}）。
   * @returns 保存した {@link ImageAsset}。
   * @throws {import("@clarisse/domain").InvalidImageAssetError} 不変条件を満たさない場合。
   */
  async execute(command: ImageAssetCommand): Promise<ImageAsset> {
    const asset = ImageAsset.of({
      id: command.id,
      url: command.url,
      provenance: command.provenance,
      licenseName: command.licenseName,
      creditRequired: command.creditRequired,
      creditText: command.creditText,
      properties: {
        subject: command.subject,
        scene: command.scene,
        topicField: command.topicField,
        mood: command.mood,
        dominantColor: command.dominantColor,
        colorTone: command.colorTone,
        brightness: command.brightness,
        composition: command.composition,
        hasPeople: command.hasPeople,
        hasText: command.hasText,
        keywords: command.keywords,
      },
    });
    await this.repository.save(asset);
    return asset;
  }
}
