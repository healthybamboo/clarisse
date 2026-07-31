import { ImageAsset, type Mapper } from "@clarisse/domain";
import { injectable } from "tsyringe";
import type { imageAssets } from "../schema/index.ts";

/** 編集元(MariaDB) `image_assets` の SELECT 行型。 */
export type ImageAssetRow = typeof imageAssets.$inferSelect;

/**
 * 編集元(MariaDB) の `image_assets` 行 → ドメイン {@link ImageAsset}（T = ImageAsset）。
 *
 * プロパティは列で持っているのでそのまま組み立てる。自由キーワードだけ JSON なので展開する
 * （壊れていても画像そのものは使えるべきなので、読めなければ空配列にする）。
 */
@injectable()
export class ImageAssetMapper implements Mapper<ImageAssetRow, ImageAsset> {
  /**
   * `image_assets` 行を {@link ImageAsset} へ写す。
   * @param row - `image_assets` の行。
   * @returns 復元した {@link ImageAsset}。
   */
  map(row: ImageAssetRow): ImageAsset {
    return new ImageAsset({
      id: row.id,
      url: row.url,
      provenance: row.provenance,
      licenseName: row.licenseName,
      creditRequired: row.creditRequired,
      creditText: row.creditText,
      properties: {
        subject: row.subject,
        scene: row.scene,
        topicField: row.topicField,
        mood: row.mood,
        dominantColor: row.dominantColor,
        colorTone: row.colorTone,
        brightness: row.brightness,
        composition: row.composition,
        hasPeople: row.hasPeople,
        hasText: row.hasText,
        keywords: this.parseKeywords(row.keywords),
      },
    });
  }

  /**
   * `keywords` 列（JSON 配列）を文字列配列へ展開する。
   * @param raw - `keywords` 列。無ければ `null`。
   * @returns キーワードの配列。空・壊れていれば空配列（画像そのものは使えるべきなので落とさない）。
   */
  private parseKeywords(raw: string | null): string[] {
    if (!raw) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
    } catch {
      return [];
    }
  }
}
