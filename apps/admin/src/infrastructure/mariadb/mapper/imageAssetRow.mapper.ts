import type { ImageAsset, Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { imageAssets } from "../schema/index.ts";

/** 編集元(MariaDB) `image_assets` の INSERT 行型。 */
export type NewImageAssetRow = typeof imageAssets.$inferInsert;

/**
 * ドメイン {@link ImageAsset} → 編集元(MariaDB) の挿入行（T = 挿入行）。
 *
 * 逆向き（行 → ドメイン）は {@link import("./imageAsset.mapper.ts").ImageAssetMapper}。
 */
@injectable()
export class ImageAssetRowMapper implements Mapper<ImageAsset, NewImageAssetRow> {
  /**
   * {@link ImageAsset} を挿入行へ写す。
   * @param asset - 保存する画像。
   * @returns `image_assets` の挿入行。
   */
  map(asset: ImageAsset): NewImageAssetRow {
    const p = asset.properties;
    return {
      id: asset.id,
      url: asset.url,
      provenance: asset.provenance,
      licenseName: asset.licenseName,
      creditRequired: asset.creditRequired,
      creditText: asset.creditText,
      subject: p.subject,
      scene: p.scene,
      topicField: p.topicField,
      mood: p.mood,
      dominantColor: p.dominantColor,
      colorTone: p.colorTone,
      brightness: p.brightness,
      composition: p.composition,
      hasPeople: p.hasPeople,
      hasText: p.hasText,
      // 空でも `[]` を書く（NULL と「キーワード無し」を取り違えないため）。
      keywords: JSON.stringify(p.keywords),
    };
  }
}
