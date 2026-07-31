import type { ImageAsset } from "@clarisse/domain";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { ImageAssetRepository } from "../../ports/imageAssetRepository.ts";

/**
 * 画像ライブラリの一覧を取るユースケース。
 */
@injectable()
export class GetImageAssets {
  constructor(
    @inject(TOKENS.IMAGE_ASSET_REPOSITORY) private readonly repository: ImageAssetRepository,
  ) {}

  /**
   * 登録済みの画像をすべて取る。
   * @returns 分野・被写体の順に並んだ {@link ImageAsset}。
   */
  async execute(): Promise<ImageAsset[]> {
    return this.repository.findAll();
  }
}
