import type { ImageAsset } from "@clarisse/domain";
import { asc, eq } from "drizzle-orm";
import { inject, injectable } from "tsyringe";
import type { ImageAssetRepository } from "../../application/ports/imageAssetRepository.ts";
import { TOKENS } from "../../di/tokens.ts";
import type { MariaDb } from "./db.ts";
import type { ImageAssetMapper } from "./mapper/imageAsset.mapper.ts";
import type { ImageAssetRowMapper } from "./mapper/imageAssetRow.mapper.ts";
import { imageAssets } from "./schema/index.ts";

/**
 * 画像ライブラリの MariaDB 実装（{@link ImageAssetRepository}）。
 *
 * `save` は主キー衝突で更新に落ちる upsert なので、登録もラベルの手直しも同じ 1 メソッドで書ける。
 */
@injectable()
export class MariaDbImageAssetRepository implements ImageAssetRepository {
  constructor(
    @inject(TOKENS.MARIA_DB) private readonly db: MariaDb,
    @inject(TOKENS.IMAGE_ASSET_MAPPER) private readonly toAsset: ImageAssetMapper,
    @inject(TOKENS.IMAGE_ASSET_ROW_MAPPER) private readonly toRow: ImageAssetRowMapper,
  ) {}

  /**
   * 画像を保存する（無ければ挿入・あれば更新）。
   * @param asset - 保存する {@link ImageAsset}。
   */
  async save(asset: ImageAsset): Promise<void> {
    const row = this.toRow.map(asset);
    const { id: _id, ...updatable } = row;
    await this.db.insert(imageAssets).values(row).onDuplicateKeyUpdate({ set: updatable });
  }

  /**
   * ID で 1 枚取る。
   * @param id - 画像 ID。
   * @returns 該当画像。無ければ `null`。
   */
  async findById(id: string): Promise<ImageAsset | null> {
    const [row] = await this.db.select().from(imageAssets).where(eq(imageAssets.id, id));
    return row ? this.toAsset.map(row) : null;
  }

  /**
   * 登録済みの画像をすべて取る（分野・被写体の順に並べる）。
   * @returns 画像の配列。1 枚も無ければ空配列。
   */
  async findAll(): Promise<ImageAsset[]> {
    const rows = await this.db
      .select()
      .from(imageAssets)
      .orderBy(asc(imageAssets.topicField), asc(imageAssets.subject));
    return rows.map((row) => this.toAsset.map(row));
  }

  /**
   * 画像を削除する。
   * @param id - 画像 ID。
   */
  async delete(id: string): Promise<void> {
    await this.db.delete(imageAssets).where(eq(imageAssets.id, id));
  }
}
