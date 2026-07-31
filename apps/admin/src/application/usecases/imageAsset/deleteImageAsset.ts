import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../di/tokens.ts";
import type { ImageAssetRepository } from "../../ports/imageAssetRepository.ts";

/**
 * 画像ライブラリから 1 枚を削除するユースケース。
 *
 * 記憶している画像そのもの（R2 のファイル）は消さない——他の記事が既に配信済みで参照している
 * 可能性があり、消すと配信済みの記事の画像が壊れるため。**ライブラリから外す＝今後は選ばれない**。
 */
@injectable()
export class DeleteImageAsset {
  constructor(
    @inject(TOKENS.IMAGE_ASSET_REPOSITORY) private readonly repository: ImageAssetRepository,
  ) {}

  /**
   * 画像をライブラリから外す。
   * @param id - 画像 ID。
   */
  async execute(id: string): Promise<void> {
    await this.repository.delete(id);
  }
}
